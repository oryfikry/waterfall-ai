import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  char,
  datetime,
  index,
  int,
  json,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  tinyint,
  uniqueIndex,
  varbinary,
  varchar,
} from "drizzle-orm/mysql-core";

// ----------------------------------------------------------------------
// Users & auth (Better Auth compatible)
// ----------------------------------------------------------------------
export const users = mysqlTable(
  "users",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    name: varchar("name", { length: 120 }),
    image: varchar("image", { length: 512 }),
    role: mysqlEnum("role", ["user", "admin"]).notNull().default("user"),
    status: mysqlEnum("status", ["active", "suspended"])
      .notNull()
      .default("active"),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    roleIdx: index("idx_users_role").on(table.role),
  }),
);

// Better Auth model alias
export const user = users;

export const session = mysqlTable(
  "session",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
    token: varchar("token", { length: 255 }).notNull().unique(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => ({
    userIdx: index("idx_session_user").on(table.userId),
  }),
);

export const account = mysqlTable(
  "account",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    accountId: varchar("account_id", { length: 255 }).notNull(),
    providerId: varchar("provider_id", { length: 255 }).notNull(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: datetime("access_token_expires_at", {
      mode: "date",
      fsp: 3,
    }),
    refreshTokenExpiresAt: datetime("refresh_token_expires_at", {
      mode: "date",
      fsp: 3,
    }),
    scope: varchar("scope", { length: 255 }),
    password: varchar("password", { length: 255 }),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    userIdx: index("idx_account_user").on(table.userId),
  }),
);

export const verification = mysqlTable(
  "verification",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    identifier: varchar("identifier", { length: 255 }).notNull(),
    value: varchar("value", { length: 255 }).notNull(),
    expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    identifierIdx: index("idx_verification_identifier").on(table.identifier),
  }),
);

export const oauthAccounts = mysqlTable(
  "oauth_accounts",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: mysqlEnum("provider", ["google", "github"]).notNull(),
    providerUserId: varchar("provider_user_id", { length: 191 }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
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
export const projects = mysqlTable(
  "projects",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    userIdx: index("idx_projects_user").on(table.userId),
  }),
);

// ----------------------------------------------------------------------
// PRDs & versions
// ----------------------------------------------------------------------
export const prds = mysqlTable(
  "prds",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    projectId: bigint("project_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    status: mysqlEnum("status", ["draft", "in_review", "approved"])
      .notNull()
      .default("draft"),
    currentVersion: int("current_version", { unsigned: true })
      .notNull()
      .default(1),
    sourceInput: mediumtext("source_input").notNull(),
    approvedAt: datetime("approved_at", { mode: "date", fsp: 3 }),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    projectIdx: index("idx_prds_project").on(table.projectId),
  }),
);

export const prdVersions = mysqlTable(
  "prd_versions",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    prdId: bigint("prd_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => prds.id, { onDelete: "cascade" }),
    version: int("version", { unsigned: true }).notNull(),
    contentMd: mediumtext("content_md").notNull(),
    changeNote: varchar("change_note", { length: 255 }),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => ({
    versionIdx: uniqueIndex("uq_prd_version").on(table.prdId, table.version),
  }),
);

export const prdClarifications = mysqlTable(
  "prd_clarifications",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    prdId: bigint("prd_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => prds.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer"),
    sortOrder: int("sort_order", { unsigned: true }).notNull().default(0),
    askedAt: datetime("asked_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    answeredAt: datetime("answered_at", { mode: "date", fsp: 3 }),
  },
  (table) => ({
    prdIdx: index("idx_clar_prd").on(table.prdId),
  }),
);

// ----------------------------------------------------------------------
// PRD sections
// ----------------------------------------------------------------------
export const prdSections = mysqlTable(
  "prd_sections",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    prdId: bigint("prd_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => prds.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    contentMd: mediumtext("content_md").notNull(),
    sortOrder: int("sort_order", { unsigned: true }).notNull(),
    status: mysqlEnum("status", ["draft", "approved"])
      .notNull()
      .default("draft"),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    prdOrderIdx: uniqueIndex("uq_prd_section_order").on(table.prdId, table.sortOrder),
  }),
);

// ----------------------------------------------------------------------
// Runs (agent execution sessions)
// ----------------------------------------------------------------------
export const runs = mysqlTable(
  "runs",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    publicId: char("public_id", { length: 16 })
      .notNull()
      .unique(),
    prdVersionId: bigint("prd_version_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => prdVersions.id, { onDelete: "restrict" }),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: mysqlEnum("status", [
      "ready",
      "running",
      "paused",
      "stalled",
      "completed",
      "cancelled",
    ])
      .notNull()
      .default("ready"),
    tokenHash: char("token_hash", { length: 64 }),
    tokenExpiresAt: datetime("token_expires_at", { mode: "date", fsp: 3 }),
    tokenRevokedAt: datetime("token_revoked_at", { mode: "date", fsp: 3 }),
    autoAdvance: tinyint("auto_advance").notNull().default(1),
    stallMinutes: smallint("stall_minutes", { unsigned: true })
      .notNull()
      .default(30),
    lastAgentActivityAt: datetime("last_agent_activity_at", {
      mode: "date",
      fsp: 3,
    }),
    startedAt: datetime("started_at", { mode: "date", fsp: 3 }),
    completedAt: datetime("completed_at", { mode: "date", fsp: 3 }),
    cancelledAt: datetime("cancelled_at", { mode: "date", fsp: 3 }),
    stalledAt: datetime("stalled_at", { mode: "date", fsp: 3 }),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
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
export const milestones = mysqlTable(
  "milestones",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    runId: bigint("run_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    sortOrder: int("sort_order", { unsigned: true }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => ({
    orderIdx: uniqueIndex("uq_milestone_order").on(table.runId, table.sortOrder),
  }),
);

export const tasks = mysqlTable(
  "tasks",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    milestoneId: bigint("milestone_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => milestones.id, { onDelete: "cascade" }),
    runId: bigint("run_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description").notNull(),
    acceptanceCriteria: text("acceptance_criteria").notNull(),
    requiredTests: json("required_tests").notNull(),
    sortOrder: int("sort_order", { unsigned: true }).notNull(),
    status: mysqlEnum("status", [
      "pending",
      "in_progress",
      "done",
      "failed",
      "skipped",
    ])
      .notNull()
      .default("pending"),
    completionSummary: text("completion_summary"),
    failReason: text("fail_reason"),
    testResults: json("test_results"),
    startedAt: datetime("started_at", { mode: "date", fsp: 3 }),
    completedAt: datetime("completed_at", { mode: "date", fsp: 3 }),
    failedAt: datetime("failed_at", { mode: "date", fsp: 3 }),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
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
export const apiAuditLog = mysqlTable(
  "api_audit_log",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    runId: bigint("run_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    taskId: bigint("task_id", { mode: "number", unsigned: true }),
    transport: mysqlEnum("transport", ["rest", "mcp"]).notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    statusCode: smallint("status_code").notNull(),
    ipAddress: varbinary("ip_address", { length: 16 }),
    userAgent: varchar("user_agent", { length: 255 }),
    requestMeta: json("request_meta"),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => ({
    runTimeIdx: index("idx_audit_run_time").on(table.runId, table.createdAt),
  }),
);

// ----------------------------------------------------------------------
// Runtime settings & audit
// ----------------------------------------------------------------------
export const appSettings = mysqlTable(
  "app_settings",
  {
    settingKey: varchar("setting_key", { length: 64 }).notNull().primaryKey(),
    valueJson: json("value_json").notNull(),
    description: varchar("description", { length: 255 }),
    updatedBy: bigint("updated_by", { mode: "number", unsigned: true }).references(
      () => users.id,
      { onDelete: "set null" },
    ),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
);

export const appSettingsAudit = mysqlTable(
  "app_settings_audit",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    settingKey: varchar("setting_key", { length: 64 }).notNull(),
    oldValue: json("old_value"),
    newValue: json("new_value").notNull(),
    changedBy: bigint("changed_by", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    changedAt: datetime("changed_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => ({
    keyTimeIdx: index("idx_settings_audit_key").on(table.settingKey, table.changedAt),
  }),
);

// ----------------------------------------------------------------------
// Quota accounting
// ----------------------------------------------------------------------
export const prdGenerationEvents = mysqlTable(
  "prd_generation_events",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    prdId: bigint("prd_id", { mode: "number", unsigned: true }).references(
      () => prds.id,
      { onDelete: "set null" },
    ),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => ({
    userTimeIdx: index("idx_gen_events_user_time").on(table.userId, table.createdAt),
  }),
);

// ----------------------------------------------------------------------
// Plans & subscriptions
// ----------------------------------------------------------------------
export const plans = mysqlTable(
  "plans",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 80 }).notNull(),
    priceIdrMonthly: int("price_idr_monthly", { unsigned: true })
      .notNull()
      .default(0),
    priceIdrYearly: int("price_idr_yearly", { unsigned: true })
      .notNull()
      .default(0),
    limitsJson: json("limits_json").notNull(),
    isActive: tinyint("is_active").notNull().default(1),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .$onUpdateFn(() => new Date()),
  },
);

export const subscriptions = mysqlTable(
  "subscriptions",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: bigint("plan_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    status: mysqlEnum("status", ["active", "expired", "cancelled", "comp"])
      .notNull()
      .default("active"),
    periodStart: datetime("period_start", { mode: "date", fsp: 3 }).notNull(),
    periodEnd: datetime("period_end", { mode: "date", fsp: 3 }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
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
export const payments = mysqlTable(
  "payments",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subscriptionId: bigint("subscription_id", { mode: "number", unsigned: true }).references(
      () => subscriptions.id,
      { onDelete: "set null" },
    ),
    planId: bigint("plan_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    billingPeriod: mysqlEnum("billing_period", ["monthly", "yearly"]).notNull(),
    dokuInvoiceNumber: varchar("doku_invoice_number", { length: 64 })
      .notNull()
      .unique(),
    dokuTransactionId: varchar("doku_transaction_id", { length: 64 }),
    channel: varchar("channel", { length: 48 }),
    amountIdr: int("amount_idr", { unsigned: true }).notNull(),
    status: mysqlEnum("status", [
      "pending",
      "paid",
      "failed",
      "expired",
      "refunded",
    ])
      .notNull()
      .default("pending"),
    rawNotification: json("raw_notification"),
    paidAt: datetime("paid_at", { mode: "date", fsp: 3 }),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`)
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
export const notifications = mysqlTable(
  "notifications",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    runId: bigint("run_id", { mode: "number", unsigned: true }).references(
      () => runs.id,
      { onDelete: "cascade" },
    ),
    type: mysqlEnum("type", [
      "run_stalled",
      "task_failed",
      "run_completed",
      "sub_expiring",
      "sub_expired",
    ]).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: varchar("body", { length: 500 }),
    readAt: datetime("read_at", { mode: "date", fsp: 3 }),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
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
