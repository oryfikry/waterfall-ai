/**
 * =====================================================================
 * The Waterfall AI — quota enforcement middleware (Elysia + Drizzle)
 * apps/api/src/middleware/quota.ts
 * =====================================================================
 *
 * Enforces the plan-based PRD generation quota (Free default: 3 / rolling
 * 7 days, adjustable from the Admin CMS via `app_settings`).
 *
 * Design decisions:
 *  1. Quota counts prd_generation_events, NOT surviving prds rows —
 *     deleting a PRD never refunds quota.
 *  2. The limit is resolved at request time:
 *        active paid subscription -> plans.limits_json.prd_weekly
 *        free / expired           -> app_settings.free_prd_weekly_limit
 *     So CMS changes apply instantly, no deploy or restart.
 *  3. Check + consume happen in ONE transaction with a lock on the user
 *     row, so two parallel requests can't both squeeze past the limit.
 *  4. Settings are cached in-process for 60s to avoid hitting MySQL on
 *     every request; admin edits propagate within a minute.
 */

import { Elysia } from "elysia";
import { and, count, eq, gt, gte, inArray, min, sql } from "drizzle-orm";
import { db, dialect } from "@waterfall/db/client";
import * as schema from "@waterfall/db/schema";
import {
  appSettings,
  plans,
  prdGenerationEvents,
  subscriptions,
  users,
} from "@waterfall/db/schema";
import type { MySqlTransaction } from "drizzle-orm/mysql-core";
import type { MySql2PreparedQueryHKT, MySql2QueryResultHKT } from "drizzle-orm/mysql2";

// ---------------------------------------------------------------------
// 1. Settings cache (60s TTL)
// ---------------------------------------------------------------------
const SETTINGS_TTL_MS = 60_000;
const settingsCache = new Map<string, { value: unknown; expiresAt: number }>();

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const hit = settingsCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value as T;

  const row = await db.query.appSettings.findFirst({
    where: eq(appSettings.settingKey, key),
  });
  const value = (row?.valueJson as T) ?? fallback;
  settingsCache.set(key, { value, expiresAt: Date.now() + SETTINGS_TTL_MS });
  return value;
}

// ---------------------------------------------------------------------
// 2. Resolve the caller's effective plan limits
// ---------------------------------------------------------------------
export interface EffectiveLimits {
  planCode: "free" | "pro" | string;
  prdWeekly: number | null; // null = unlimited (soft cap handled separately)
  concurrentRuns: number | null;
  tokenMaxDays: number;
}

export async function resolveLimits(userId: number): Promise<EffectiveLimits> {
  // Defense-in-depth: suspended accounts should not consume quota or resolve plans
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { status: true },
  });
  if (!user || user.status !== "active") {
    throw new Error("User account is not active");
  }

  // Active (or complimentary) subscription whose period hasn't ended
  const sub = await db
    .select({ limits: plans.limitsJson, code: plans.code })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(
      and(
        eq(subscriptions.userId, userId),
        inArray(subscriptions.status, ["active", "comp"]),
        gt(subscriptions.periodEnd, new Date()),
      ),
    )
    .limit(1);

  if (sub.length > 0) {
    const l = sub[0].limits as Record<string, number | null>;
    return {
      planCode: sub[0].code,
      prdWeekly: l.prd_weekly ?? null,
      concurrentRuns: l.concurrent_runs ?? null,
      tokenMaxDays: l.token_max_days ?? 30,
    };
  }

  // No active subscription -> Free tier, limit read from CMS settings
  return {
    planCode: "free",
    prdWeekly: await getSetting<number>("free_prd_weekly_limit", 3),
    concurrentRuns: 1,
    tokenMaxDays: await getSetting<number>("default_token_days", 7),
  };
}

// ---------------------------------------------------------------------
// 3. Atomic check-and-consume
// ---------------------------------------------------------------------
export class QuotaExceededError extends Error {
  constructor(
    public readonly used: number,
    public readonly limit: number,
    public readonly retryAt: Date, // when the oldest counted event ages out
  ) {
    super("PRD generation quota exceeded");
  }
}

// Dialect-specific row lock for MySQL transactions. SQLite serializes via
// the transaction itself, so no explicit lock is needed there.
type MySqlTx = MySqlTransaction<
  MySql2QueryResultHKT,
  MySql2PreparedQueryHKT,
  typeof schema
>;

function isMysqlTransaction(tx: unknown): tx is MySqlTx {
  return dialect === "mysql";
}

async function lockUserRow(tx: unknown, userId: number): Promise<void> {
  if (!isMysqlTransaction(tx)) return;
  await tx.execute(
    sql`SELECT id FROM ${users} WHERE id = ${userId} FOR UPDATE`,
  );
}

/**
 * Call this at the START of the PRD generation flow. If it returns,
 * one quota slot has been consumed (event row inserted). If generation
 * later fails server-side (LLM error), delete the event to refund:
 * that's our fault, not the user's.
 */
export async function consumePrdQuota(userId: number): Promise<{ eventId: number }> {
  const limits = await resolveLimits(userId);
  const windowStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  return db.transaction(async (tx) => {
    // Serialize concurrent generate calls from the same user.
    // MySQL: explicit row lock. SQLite: transaction itself serializes access.
    await lockUserRow(tx, userId);

    if (limits.prdWeekly !== null) {
      const countResult = await tx
        .select({ used: count() })
        .from(prdGenerationEvents)
        .where(
          and(
            eq(prdGenerationEvents.userId, userId),
            gte(prdGenerationEvents.createdAt, windowStart),
          ),
        );
      const used = Number(countResult[0]?.used ?? 0);
      if (!Number.isFinite(used)) {
        throw new Error("Invalid quota count from database");
      }

      if (used >= limits.prdWeekly) {
        const oldestResult = await tx
          .select({ oldest: min(prdGenerationEvents.createdAt) })
          .from(prdGenerationEvents)
          .where(
            and(
              eq(prdGenerationEvents.userId, userId),
              gte(prdGenerationEvents.createdAt, windowStart),
            ),
          );
        const oldestRaw = oldestResult[0]?.oldest;
        const oldest = oldestRaw instanceof Date ? oldestRaw : new Date(String(oldestRaw));
        if (Number.isNaN(oldest.getTime())) {
          throw new Error("Invalid oldest quota event timestamp");
        }

        const retryAt = new Date(oldest.getTime() + 7 * 24 * 3600 * 1000);
        throw new QuotaExceededError(used, limits.prdWeekly, retryAt);
      }
    }

    const insertResult = await tx
      .insert(prdGenerationEvents)
      .values({ userId });

    const eventId = extractInsertId(insertResult);
    return { eventId };
  });
}

function extractInsertId(result: unknown): number {
  if (dialect === "sqlite") {
    const sqliteResult = result as { lastInsertRowid?: number | bigint };
    return Number(sqliteResult.lastInsertRowid ?? 0);
  }
  const mysqlResult = result as Array<{ insertId: string | number }>;
  return Number(mysqlResult[0]?.insertId ?? 0);
}

/** Refund a slot when generation fails for server-side reasons. */
export async function refundPrdQuota(eventId: number, userId: number): Promise<void> {
  await db
    .delete(prdGenerationEvents)
    .where(
      and(
        eq(prdGenerationEvents.id, eventId),
        eq(prdGenerationEvents.userId, userId),
      ),
    );
}

// ---------------------------------------------------------------------
// 4. Elysia plugin — attach to routes that generate PRDs
// ---------------------------------------------------------------------
export const quotaGuard = new Elysia({ name: "quota-guard" })
  .error({ QUOTA_EXCEEDED: QuotaExceededError })
  .onError(({ code, error, set }) => {
    if (code === "QUOTA_EXCEEDED") {
      const e = error as QuotaExceededError;
      set.status = 429;
      set.headers["Retry-After"] = Math.max(
        1,
        Math.ceil((e.retryAt.getTime() - Date.now()) / 1000),
      ).toString();
      return {
        error: "quota_exceeded",
        message: `You've used ${e.used}/${e.limit} PRD generations this week.`,
        used: e.used,
        limit: e.limit,
        resets_at: e.retryAt.toISOString(),
        upgrade_url: "/settings/billing",
      };
    }
  });

// ---------------------------------------------------------------------
// 5. Usage in the PRD routes
// ---------------------------------------------------------------------
//
// import { quotaGuard, consumePrdQuota, refundPrdQuota } from "../middleware/quota";
//
// export const prdRoutes = new Elysia({ prefix: "/api/prds" })
//   .use(authPlugin)          // must run first: provides ctx.user
//   .use(quotaGuard)
//   .post("/generate", async ({ user, body }) => {
//     const { eventId } = await consumePrdQuota(user.id); // throws 429 if over
//     try {
//       const prd = await generatePrd(user.id, body);      // LLM pipeline
//       await linkEventToPrd(eventId, prd.id);             // sets prd_generation_events.prd_id
//       return prd;
//     } catch (err) {
//       await refundPrdQuota(eventId, user.id);            // server fault -> refund
//       throw err;
//     }
//   })
//   // Section regeneration does NOT consume quota — it's part of refining
//   // an already-counted PRD:
//   .post("/:id/sections/:sectionId/regenerate", regenerateSection);
//
// ---------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------
// - Pro "unlimited" uses the same path: plans.limits_json.prd_weekly = 100
//   acts as the fair-use soft cap (CMS-adjustable via plan edit).
// - Clarifying-question rounds (F-01.2) don't consume quota; only the
//   final "generate" action does.
// - The same resolveLimits() feeds run creation (concurrent_runs check)
//   and handoff generation (token_max_days clamp) — one source of truth.
// - Add a unit test matrix: under limit / at limit / over limit /
//   parallel double-spend (two simultaneous generates at limit-1 must
//   yield exactly one success) / CMS limit change takes effect <= 60s.
