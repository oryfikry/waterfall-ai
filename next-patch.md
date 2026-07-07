# Next Patch — The Waterfall AI source-files review

> Generated from analysis of `source-files/prd.md`, `source-files/schema.sql`, `source-files/docker-compose.yml`, and `source-files/quota-middleware.ts`.

## 1. Goal of this patch

Fix the highest-risk issues identified in the existing artifacts so the local-dev stack and quota enforcement are safe, consistent, and ready for the implementation milestones (M1–M8).

## 2. Critical findings

### 2.1 Quota middleware — `source-files/quota-middleware.ts`

| # | Issue | Risk | Proposed fix |
|---|---|---|---|
| Q1 | `COUNT(*)` result cast with `as unknown as [{ used: number }]` hides mysql2 string/BigInt returns | Quota bypass or false rejection | Parse with `Number()` and validate finite |
| Q2 | `refundPrdQuota(eventId)` deletes by auto-increment ID only | Quota manipulation if IDs are guessed | Delete by `(eventId, userId)` or verify ownership |
| Q3 | `resolveLimits()` never checks `users.status` | Suspended users may still consume quota | Add `status = 'active'` filter |
| Q4 | Settings cache is process-local `Map` | Inconsistent quota/plan limits across API instances | Document as dev-only; add TODO for Redis/distributed cache |
| Q5 | Overlapping active subscriptions are resolved with `.limit(1)` | Ambiguous effective plan | Enforce single active subscription or pick newest explicitly |
| Q6 | Quota consumed at start of generation flow before clarifying questions | May charge user before ambiguity is resolved | Consume only after clarifications are answered |
| Q7 | `sql` template uses `tx.execute` mixed with Drizzle ORM in same transaction | Works but inconsistent style | Keep raw SQL for `FOR UPDATE`; use ORM for typed inserts |

### 2.2 Schema — `source-files/schema.sql`

| # | Issue | Risk | Proposed fix |
|---|---|---|---|
| S1 | `runs.public_id CHAR(16)` called a "hashed" ID | Collision / insufficient entropy | Either document entropy math or switch to `CHAR(32/64)` |
| S2 | Task dependency model is linear-only (`sort_order`) | PRD says "explicit dependencies" but schema cannot express DAGs | Decide: linear-only v1 or add `task_dependencies` table |
| S3 | `tasks.status = 'skipped'` exists but state machine undefined | Unknown dashboard/run behavior | Add `skipped` transitions to PRD/run engine |
| S4 | Missing `failed_at` / `cancelled_at` / `stalled_at` columns | Weak audit timeline | Add temporal columns to `runs` and `tasks` |
| S5 | `api_audit_log.request_meta` JSON has no schema/validation | Tokens could leak into audit log | Add code-level sanitizer + tests |
| S6 | `plans.limits_json` unvalidated JSON | Typos silently break enforcement | Add Drizzle/Zod validation layer |
| S7 | No constraint preventing multiple active subscriptions | Billing ambiguity | Add partial unique index or application guard |

### 2.3 Docker Compose — `source-files/docker-compose.yml`

| # | Issue | Risk | Proposed fix |
|---|---|---|---|
| D1 | `api` healthcheck uses `wget` | `oven/bun` image may lack `wget`; stack never becomes healthy | Replace with `curl` or Bun-based healthcheck |
| D2 | Dockerfile references (`apps/web/Dockerfile.web`, `apps/api/Dockerfile.api`) do not exist | `docker compose up --build` fails | Create the two Dockerfiles |
| D3 | `bun.lock` referenced but Bun version/lockfile format unspecified | Lockfile mismatch | Pin Bun version and lockfile format |
| D4 | MySQL port `3306` exposed to host | Prod leak risk | Keep for dev; document prod removal |

### 2.4 PRD consistency — `source-files/prd.md`

| # | Issue | Risk | Proposed fix |
|---|---|---|---|
| P1 | FR-03.2 says "explicit dependencies" but model is linear | Schema/PRD mismatch | Replace "dependencies" with "strict sequential order" or add dependency table |
| P2 | Pause-on-failure flow not in state machine | Run engine behavior ambiguous | Add `running → paused` transition on task failure |
| P3 | Pro "unlimited" with 100/week soft cap is contradictory | Middleware treats it as hard limit | Define soft-cap behavior (warn vs throttle vs block) |
| P4 | Comp Pro subscriptions mentioned but not priced/documented | Admin CMS behavior unclear | Add comp-tier note to PRD |

## 3. Recommended execution order

1. **Stabilize local dev stack** (D1, D2, D3)
2. **Fix quota middleware correctness** (Q1, Q2, Q3)
3. **Clarify schema semantics** (S2, S3, P1, P2)
4. **Harden schema constraints** (S4, S6, S7)
5. **Document operational limitations** (Q4, D4, P3, P4)

## 4. Files to modify

- `source-files/quota-middleware.ts`
- `source-files/schema.sql`
- `source-files/docker-compose.yml`
- `source-files/prd.md`
- Create `apps/web/Dockerfile.web`
- Create `apps/api/Dockerfile.api`
