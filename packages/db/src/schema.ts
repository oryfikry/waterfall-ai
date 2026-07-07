import { relations, sql } from "drizzle-orm";
import {
  blob,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// ----------------------------------------------------------------------
// Users & auth (Better Auth compatible)
// ----------------------------------------------------------------------
export const users = sqliteTable(
  "users",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" })
      .notNull()
      .default(false),
    name: text("name"),
    image: text("image"),
    role: text("role", { enum: ["user", "admin"] })
      .notNull()
      .default("user"),
    status: text("status", { enum: ["active", "suspended"] })
      .notNull()
      .default("active"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    roleIdx: index("idx_users_role").on(table.role),
  }),
);

// Better Auth model alias
export const user = users;

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => ({
    userIdx: index("idx_session_user").on(table.userId),
  }),
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    userIdx: index("idx_account_user").on(table.userId),
  }),
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    identifierIdx: index("idx_verification_identifier").on(table.identifier),
  }),
);

export const oauthAccounts = sqliteTable(
  "oauth_accounts",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: ["google", "github"] }).notNull(),
    providerUserId: text("provider_user_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    providerAccountIdx: uniqueIndex("uq_provider_account").on(
      table.provider,
      table.providerUserId,
    ),
  }),
);

// ----------------------------------------------------------------------
// Projects
// ----------------------------------------------------------------------
export const projects = sqliteTable(
  "projects",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    userIdx: index("idx_projects_user").on(table.userId),
  }),
);

// ----------------------------------------------------------------------
// PRDs & versions
// ----------------------------------------------------------------------
export const prds = sqliteTable(
  "prds",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("project_id", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status", { enum: ["draft", "in_review", "approved"] })
      .notNull()
      .default("draft"),
    currentVersion: integer("current_version", { mode: "number" })
      .notNull()
      .default(1),
    sourceInput: text("source_input").notNull(),
    approvedAt: integer("approved_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    projectIdx: index("idx_prds_project").on(table.projectId),
  }),
);

export const prdVersions = sqliteTable(
  "prd_versions",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    prdId: integer("prd_id", { mode: "number" })
      .notNull()
      .references(() => prds.id, { onDelete: "cascade" }),
    version: integer("version", { mode: "number" }).notNull(),
    contentMd: text("content_md").notNull(),
    changeNote: text("change_note"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    versionIdx: uniqueIndex("uq_prd_version").on(table.prdId, table.version),
  }),
);

export const prdClarifications = sqliteTable(
  "prd_clarifications",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    prdId: integer("prd_id", { mode: "number" })
      .notNull()
      .references(() => prds.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer"),
    sortOrder: integer("sort_order", { mode: "number" }).notNull().default(0),
    askedAt: integer("asked_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    answeredAt: integer("answered_at", { mode: "timestamp_ms" }),
  },
  (table) => ({
    prdIdx: index("idx_clar_prd").on(table.prdId),
  }),
);

export const prdSections = sqliteTable(
  "prd_sections",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    prdId: integer("prd_id", { mode: "number" })
      .notNull()
      .references(() => prds.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    contentMd: text("content_md").notNull(),
    sortOrder: integer("sort_order", { mode: "number" }).notNull(),
    status: text("status", { enum: ["draft", "approved"] })
      .notNull()
      .default("draft"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    prdOrderIdx: uniqueIndex("uq_prd_section_order").on(table.prdId, table.sortOrder),
  }),
);

// ----------------------------------------------------------------------
// Runs (agent execution sessions)
// ----------------------------------------------------------------------
export const runs = sqliteTable(
  "runs",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    publicId: text("public_id").notNull().unique(),
    prdVersionId: integer("prd_version_id", { mode: "number" })
      .notNull()
      .references(() => prdVersions.id, { onDelete: "restrict" }),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["ready", "running", "paused", "stalled", "completed", "cancelled"],
    })
      .notNull()
      .default("ready"),
    tokenHash: text("token_hash"),
    tokenExpiresAt: integer("token_expires_at", { mode: "timestamp_ms" }),
    tokenRevokedAt: integer("token_revoked_at", { mode: "timestamp_ms" }),
    autoAdvance: integer("auto_advance", { mode: "boolean" })
      .notNull()
      .default(true),
    stallMinutes: integer("stall_minutes", { mode: "number" })
      .notNull()
      .default(30),
    lastAgentActivityAt: integer("last_agent_activity_at", {
      mode: "timestamp_ms",
    }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
    cancelledAt: integer("cancelled_at", { mode: "timestamp_ms" }),
    stalledAt: integer("stalled_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    userIdx: index("idx_runs_user").on(table.userId),
    statusIdx: index("idx_runs_status").on(table.status),
    tokenIdx: index("idx_runs_token").on(table.tokenHash),
  }),
);

// ----------------------------------------------------------------------
// Milestones & tasks
// ----------------------------------------------------------------------
export const milestones = sqliteTable(
  "milestones",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    runId: integer("run_id", { mode: "number" })
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    sortOrder: integer("sort_order", { mode: "number" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    orderIdx: uniqueIndex("uq_milestone_order").on(table.runId, table.sortOrder),
  }),
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    milestoneId: integer("milestone_id", { mode: "number" })
      .notNull()
      .references(() => milestones.id, { onDelete: "cascade" }),
    runId: integer("run_id", { mode: "number" })
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    acceptanceCriteria: text("acceptance_criteria").notNull(),
    requiredTests: text("required_tests", { mode: "json" }).notNull(),
    sortOrder: integer("sort_order", { mode: "number" }).notNull(),
    status: text("status", {
      enum: ["pending", "in_progress", "done", "failed", "skipped"],
    })
      .notNull()
      .default("pending"),
    completionSummary: text("completion_summary"),
    failReason: text("fail_reason"),
    testResults: text("test_results", { mode: "json" }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
    failedAt: integer("failed_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    orderIdx: uniqueIndex("uq_task_order").on(table.runId, table.sortOrder),
    runStatusIdx: index("idx_tasks_run_status").on(
      table.runId,
      table.status,
      table.sortOrder,
    ),
    milestoneIdx: index("idx_tasks_milestone").on(table.milestoneId),
  }),
);

// ----------------------------------------------------------------------
// Agent traffic audit log (REST + MCP)
// ----------------------------------------------------------------------
export const apiAuditLog = sqliteTable(
  "api_audit_log",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    runId: integer("run_id", { mode: "number" })
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    taskId: integer("task_id", { mode: "number" }),
    transport: text("transport", { enum: ["rest", "mcp"] }).notNull(),
    action: text("action").notNull(),
    statusCode: integer("status_code", { mode: "number" }).notNull(),
    ipAddress: blob("ip_address"),
    userAgent: text("user_agent"),
    requestMeta: text("request_meta", { mode: "json" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    runTimeIdx: index("idx_audit_run_time").on(table.runId, table.createdAt),
  }),
);

// ----------------------------------------------------------------------
// Runtime settings & audit
// ----------------------------------------------------------------------
export const appSettings = sqliteTable(
  "app_settings",
  {
    settingKey: text("setting_key").notNull().primaryKey(),
    valueJson: text("value_json", { mode: "json" }).notNull(),
    description: text("description"),
    updatedBy: integer("updated_by", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" },
    ),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
);

export const appSettingsAudit = sqliteTable(
  "app_settings_audit",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    settingKey: text("setting_key").notNull(),
    oldValue: text("old_value", { mode: "json" }),
    newValue: text("new_value", { mode: "json" }).notNull(),
    changedBy: integer("changed_by", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    changedAt: integer("changed_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    keyTimeIdx: index("idx_settings_audit_key").on(table.settingKey, table.changedAt),
  }),
);

// ----------------------------------------------------------------------
// Quota accounting
// ----------------------------------------------------------------------
export const prdGenerationEvents = sqliteTable(
  "prd_generation_events",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    prdId: integer("prd_id", { mode: "number" }).references(() => prds.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    userTimeIdx: index("idx_gen_events_user_time").on(table.userId, table.createdAt),
  }),
);

// ----------------------------------------------------------------------
// Plans & subscriptions
// ----------------------------------------------------------------------
export const plans = sqliteTable(
  "plans",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    priceIdrMonthly: integer("price_idr_monthly", { mode: "number" })
      .notNull()
      .default(0),
    priceIdrYearly: integer("price_idr_yearly", { mode: "number" })
      .notNull()
      .default(0),
    limitsJson: text("limits_json", { mode: "json" }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
);

export const subscriptions = sqliteTable(
  "subscriptions",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: integer("plan_id", { mode: "number" })
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    status: text("status", { enum: ["active", "expired", "cancelled", "comp"] })
      .notNull()
      .default("active"),
    periodStart: integer("period_start", { mode: "timestamp_ms" }).notNull(),
    periodEnd: integer("period_end", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    userStatusIdx: index("idx_subs_user_status").on(
      table.userId,
      table.status,
      table.periodEnd,
    ),
  }),
);

// ----------------------------------------------------------------------
// DOKU payments
// ----------------------------------------------------------------------
export const payments = sqliteTable(
  "payments",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subscriptionId: integer("subscription_id", { mode: "number" }).references(
      () => subscriptions.id,
      { onDelete: "set null" },
    ),
    planId: integer("plan_id", { mode: "number" })
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    billingPeriod: text("billing_period", { enum: ["monthly", "yearly"] })
      .notNull(),
    dokuInvoiceNumber: text("doku_invoice_number").notNull().unique(),
    dokuTransactionId: text("doku_transaction_id"),
    channel: text("channel"),
    amountIdr: integer("amount_idr", { mode: "number" }).notNull(),
    status: text("status", {
      enum: ["pending", "paid", "failed", "expired", "refunded"],
    })
      .notNull()
      .default("pending"),
    rawNotification: text("raw_notification", { mode: "json" }),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    userTimeIdx: index("idx_payments_user_time").on(table.userId, table.createdAt),
    statusIdx: index("idx_payments_status").on(table.status),
  }),
);

// ----------------------------------------------------------------------
// In-app notifications
// ----------------------------------------------------------------------
export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("user_id", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    runId: integer("run_id", { mode: "number" }).references(() => runs.id, {
      onDelete: "cascade",
    }),
    type: text("type", {
      enum: [
        "run_stalled",
        "task_failed",
        "run_completed",
        "sub_expiring",
        "sub_expired",
      ],
    }).notNull(),
    title: text("title").notNull(),
    body: text("body"),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`),
  },
  (table) => ({
    userUnreadIdx: index("idx_notif_user_unread").on(
      table.userId,
      table.readAt,
      table.createdAt,
    ),
  }),
);

// ----------------------------------------------------------------------
// Relations (optional, enable when needed)
// ----------------------------------------------------------------------
export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  subscriptions: many(subscriptions),
  payments: many(payments),
  notifications: many(notifications),
  oauthAccounts: many(oauthAccounts),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  prds: many(prds),
}));

export const prdsRelations = relations(prds, ({ one, many }) => ({
  project: one(projects, { fields: [prds.projectId], references: [projects.id] }),
  versions: many(prdVersions),
  clarifications: many(prdClarifications),
  sections: many(prdSections),
}));

export const prdVersionsRelations = relations(prdVersions, ({ one }) => ({
  prd: one(prds, { fields: [prdVersions.prdId], references: [prds.id] }),
}));

export const prdClarificationsRelations = relations(prdClarifications, ({ one }) => ({
  prd: one(prds, { fields: [prdClarifications.prdId], references: [prds.id] }),
}));

export const prdSectionsRelations = relations(prdSections, ({ one }) => ({
  prd: one(prds, { fields: [prdSections.prdId], references: [prds.id] }),
}));

export const runsRelations = relations(runs, ({ one, many }) => ({
  prdVersion: one(prdVersions, {
    fields: [runs.prdVersionId],
    references: [prdVersions.id],
  }),
  user: one(users, { fields: [runs.userId], references: [users.id] }),
  milestones: many(milestones),
  tasks: many(tasks),
}));
