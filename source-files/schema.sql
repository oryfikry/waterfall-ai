-- =====================================================================
-- The Waterfall AI — MySQL schema (v1 sketch)
-- MySQL 8.0+, InnoDB, utf8mb4
-- =====================================================================

CREATE DATABASE IF NOT EXISTS waterfall_ai
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE waterfall_ai;

-- ---------------------------------------------------------------------
-- Users & auth
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(255)    NOT NULL UNIQUE,
  name          VARCHAR(120)    NULL,
  role          ENUM('user','admin') NOT NULL DEFAULT 'user',
  status        ENUM('active','suspended') NOT NULL DEFAULT 'active',
  password_hash VARCHAR(255)    NULL,              -- NULL if OAuth-only
  avatar_url    VARCHAR(512)    NULL,
  created_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                                ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

CREATE TABLE oauth_accounts (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id           BIGINT UNSIGNED NOT NULL,
  provider          ENUM('google','github') NOT NULL,
  provider_user_id  VARCHAR(191) NOT NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_provider_account (provider, provider_user_id),
  CONSTRAINT fk_oauth_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------
CREATE TABLE projects (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NOT NULL,
  name        VARCHAR(160)    NOT NULL,
  description TEXT            NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                              ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_projects_user (user_id),
  CONSTRAINT fk_projects_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- PRDs & versions
-- ---------------------------------------------------------------------
CREATE TABLE prds (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id      BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(200)    NOT NULL,
  status          ENUM('draft','in_review','approved') NOT NULL DEFAULT 'draft',
  current_version INT UNSIGNED    NOT NULL DEFAULT 1,
  source_input    MEDIUMTEXT      NOT NULL,  -- the user's original free-text idea
  approved_at     DATETIME(3)     NULL,
  created_at      DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                                  ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_prds_project (project_id),
  CONSTRAINT fk_prds_project FOREIGN KEY (project_id)
    REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE prd_versions (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  prd_id      BIGINT UNSIGNED NOT NULL,
  version     INT UNSIGNED    NOT NULL,
  content_md  MEDIUMTEXT      NOT NULL,      -- full markdown of this version
  change_note VARCHAR(255)    NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_prd_version (prd_id, version),
  CONSTRAINT fk_prdver_prd FOREIGN KEY (prd_id)
    REFERENCES prds(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Clarifying Q&A asked during generation (ambiguity resolution audit trail)
CREATE TABLE prd_clarifications (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  prd_id     BIGINT UNSIGNED NOT NULL,
  question   TEXT            NOT NULL,
  answer     TEXT            NULL,           -- NULL until the user answers
  asked_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  answered_at DATETIME(3)    NULL,
  KEY idx_clar_prd (prd_id),
  CONSTRAINT fk_clar_prd FOREIGN KEY (prd_id)
    REFERENCES prds(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Runs (agent execution sessions)
-- ---------------------------------------------------------------------
CREATE TABLE runs (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id        CHAR(16)        NOT NULL UNIQUE,  -- 16 URL-safe chars ~= 96 bits entropy; HMAC-derived or CSPRNG
  prd_version_id   BIGINT UNSIGNED NOT NULL,
  user_id          BIGINT UNSIGNED NOT NULL,          -- denormalized for fast auth checks
  status           ENUM('ready','running','paused','stalled',
                        'completed','cancelled') NOT NULL DEFAULT 'ready',
  -- token: plaintext is shown once at handoff generation, never stored
  token_hash       CHAR(64)        NULL,              -- SHA-256 hex of the run token
  token_expires_at DATETIME(3)     NULL,
  token_revoked_at DATETIME(3)     NULL,
  auto_advance     TINYINT(1)      NOT NULL DEFAULT 1, -- 0 = human approval gate per task
  stall_minutes    SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  last_agent_activity_at DATETIME(3) NULL,
  started_at       DATETIME(3)     NULL,
  completed_at     DATETIME(3)     NULL,
  cancelled_at     DATETIME(3)     NULL,
  stalled_at       DATETIME(3)     NULL,
  created_at       DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                                   ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_runs_user (user_id),
  KEY idx_runs_status (status),
  KEY idx_runs_token (token_hash),
  CONSTRAINT fk_runs_prdver FOREIGN KEY (prd_version_id)
    REFERENCES prd_versions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_runs_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Milestones & tasks
-- ---------------------------------------------------------------------
CREATE TABLE milestones (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  run_id     BIGINT UNSIGNED NOT NULL,
  title      VARCHAR(200)    NOT NULL,
  sort_order INT UNSIGNED    NOT NULL,
  created_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_milestone_order (run_id, sort_order),
  CONSTRAINT fk_ms_run FOREIGN KEY (run_id)
    REFERENCES runs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tasks (
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  milestone_id        BIGINT UNSIGNED NOT NULL,
  run_id              BIGINT UNSIGNED NOT NULL,      -- denormalized for the next-task query
  title               VARCHAR(200)    NOT NULL,
  description         TEXT            NOT NULL,
  acceptance_criteria TEXT            NOT NULL,
  required_tests      JSON            NOT NULL,      -- e.g. {"unit": true, "e2e": true}
  sort_order          INT UNSIGNED    NOT NULL,      -- global order within the run
  status              ENUM('pending','in_progress','done','failed',
                           'skipped') NOT NULL DEFAULT 'pending',
  completion_summary  TEXT            NULL,          -- agent-reported
  fail_reason         TEXT            NULL,          -- agent-reported
  test_results        JSON            NULL,          -- {"unit":{"passed":8,"failed":0},"e2e":{...}}
  started_at          DATETIME(3)     NULL,
  completed_at        DATETIME(3)     NULL,
  failed_at           DATETIME(3)     NULL,
  created_at          DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_task_order (run_id, sort_order),
  KEY idx_tasks_run_status (run_id, status, sort_order),  -- powers next-task lookup
  KEY idx_tasks_milestone (milestone_id),
  CONSTRAINT fk_tasks_ms FOREIGN KEY (milestone_id)
    REFERENCES milestones(id) ON DELETE CASCADE,
  CONSTRAINT fk_tasks_run FOREIGN KEY (run_id)
    REFERENCES runs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Agent traffic audit log (REST + MCP)
-- ---------------------------------------------------------------------
CREATE TABLE api_audit_log (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  run_id      BIGINT UNSIGNED NOT NULL,
  task_id     BIGINT UNSIGNED NULL,
  transport   ENUM('rest','mcp') NOT NULL,
  action      VARCHAR(64)     NOT NULL,   -- 'next_task','complete_task','fail_task','get_run_status'
  status_code SMALLINT        NOT NULL,   -- HTTP code, or 200/400 semantics for MCP tool results
  ip_address  VARBINARY(16)   NULL,       -- INET6_ATON()
  user_agent  VARCHAR(255)    NULL,
  request_meta JSON           NULL,       -- sanitized; never store tokens
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_audit_run_time (run_id, created_at),
  CONSTRAINT fk_audit_run FOREIGN KEY (run_id)
    REFERENCES runs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =====================================================================
-- Key query: fetch the agent's next task (idempotent)
-- =====================================================================
-- If a task is already in_progress, return it; otherwise return the
-- lowest-order pending task. Wrap in a transaction with row locking
-- to stay safe under concurrent polling:
--
--   SELECT * FROM tasks
--   WHERE run_id = ?
--     AND status IN ('in_progress','pending')
--   ORDER BY FIELD(status,'in_progress','pending'), sort_order
--   LIMIT 1
--   FOR UPDATE;
--
-- If none: mark run 'completed' and respond {"status":"run_complete"}.
-- If found and status='pending': set status='in_progress',
-- started_at=NOW(3), runs.last_agent_activity_at=NOW(3).

-- =====================================================================
-- v1.2 additions: CMS settings, quotas, plans, DOKU payments, notifications
-- =====================================================================

-- ---------------------------------------------------------------------
-- Runtime settings (editable from Admin CMS, no deploy needed)
-- ---------------------------------------------------------------------
CREATE TABLE app_settings (
  setting_key  VARCHAR(64)     NOT NULL PRIMARY KEY,
  value_json   JSON            NOT NULL,
  description  VARCHAR(255)    NULL,
  updated_by   BIGINT UNSIGNED NULL,   -- admin user id
  updated_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                               ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_settings_admin FOREIGN KEY (updated_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE app_settings_audit (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(64)     NOT NULL,
  old_value   JSON            NULL,
  new_value   JSON            NOT NULL,
  changed_by  BIGINT UNSIGNED NOT NULL,
  changed_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_settings_audit_key (setting_key, changed_at),
  CONSTRAINT fk_settings_audit_admin FOREIGN KEY (changed_by)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Seed defaults
INSERT INTO app_settings (setting_key, value_json, description) VALUES
  ('free_prd_weekly_limit',   CAST(3 AS JSON),  'Free-tier PRD generations per rolling 7 days'),
  ('default_stall_minutes',   CAST(30 AS JSON), 'Minutes of agent inactivity before a run is flagged stalled'),
  ('default_token_days',      CAST(7 AS JSON),  'Default run token lifetime in days'),
  ('pro_prd_weekly_soft_cap', CAST(100 AS JSON),'Fair-use soft cap for Pro PRD generations per rolling 7 days');

-- ---------------------------------------------------------------------
-- Quota accounting: count generation EVENTS, not surviving PRD rows
-- (deleting a PRD does not refund quota)
-- ---------------------------------------------------------------------
CREATE TABLE prd_generation_events (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL,
  prd_id     BIGINT UNSIGNED NULL,      -- SET NULL if the PRD is later deleted
  created_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_gen_events_user_time (user_id, created_at),   -- powers the quota check
  CONSTRAINT fk_gen_events_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gen_events_prd FOREIGN KEY (prd_id)
    REFERENCES prds(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Quota check (rolling 7-day window):
--   SELECT COUNT(*) FROM prd_generation_events
--   WHERE user_id = ? AND created_at >= NOW(3) - INTERVAL 7 DAY;
-- Compare against the user's plan limit (or free_prd_weekly_limit).

-- ---------------------------------------------------------------------
-- Plans & subscriptions (prepaid periods — DOKU channels are one-time)
-- ---------------------------------------------------------------------
CREATE TABLE plans (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code              VARCHAR(32)   NOT NULL UNIQUE,   -- 'free', 'pro'
  name              VARCHAR(80)   NOT NULL,
  price_idr_monthly INT UNSIGNED  NOT NULL DEFAULT 0,
  price_idr_yearly  INT UNSIGNED  NOT NULL DEFAULT 0,
  limits_json       JSON          NOT NULL,
  -- e.g. {"prd_weekly": 3, "concurrent_runs": 1, "token_max_days": 7,
  --       "version_history": 5}  (null value = unlimited)
  is_active         TINYINT(1)    NOT NULL DEFAULT 1,
  created_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                                  ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

INSERT INTO plans (code, name, price_idr_monthly, price_idr_yearly, limits_json) VALUES
  ('free', 'Free', 0, 0,
   '{"prd_weekly": 3, "concurrent_runs": 1, "token_max_days": 7, "version_history": 5}'),
  ('pro', 'Pro', 99000, 990000,
   '{"prd_weekly": 100, "concurrent_runs": 10, "token_max_days": 30, "version_history": null}');

CREATE TABLE subscriptions (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      BIGINT UNSIGNED NOT NULL,
  plan_id      BIGINT UNSIGNED NOT NULL,
  status       ENUM('active','expired','cancelled','comp') NOT NULL DEFAULT 'active',
               -- 'comp' = complimentary, granted from Admin CMS
  period_start DATETIME(3)     NOT NULL,
  period_end   DATETIME(3)     NOT NULL,   -- extended by each successful payment
  is_active    TINYINT(1) AS (CASE WHEN status IN ('active','comp') THEN 1 ELSE NULL END) STORED,
  created_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                               ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_subs_user_status (user_id, status, period_end),
  UNIQUE KEY uq_subs_one_active (user_id, is_active),
  CONSTRAINT fk_subs_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_subs_plan FOREIGN KEY (plan_id)
    REFERENCES plans(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- DOKU payments
-- webhook is the source of truth; must be idempotent
-- ---------------------------------------------------------------------
CREATE TABLE payments (
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id             BIGINT UNSIGNED NOT NULL,
  subscription_id     BIGINT UNSIGNED NULL,
  plan_id             BIGINT UNSIGNED NOT NULL,
  billing_period      ENUM('monthly','yearly') NOT NULL,
  doku_invoice_number VARCHAR(64)   NOT NULL UNIQUE,  -- our generated invoice no. sent to DOKU
  doku_transaction_id VARCHAR(64)   NULL,             -- from DOKU notification
  channel             VARCHAR(48)   NULL,             -- 'QRIS','VIRTUAL_ACCOUNT_BCA','EMONEY_OVO','CREDIT_CARD',...
  amount_idr          INT UNSIGNED  NOT NULL,
  status              ENUM('pending','paid','failed','expired','refunded')
                                    NOT NULL DEFAULT 'pending',
  raw_notification    JSON          NULL,             -- last verified DOKU payload (reconciliation)
  paid_at             DATETIME(3)   NULL,
  created_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                                    ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_payments_user_time (user_id, created_at),
  KEY idx_payments_status (status),
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_sub FOREIGN KEY (subscription_id)
    REFERENCES subscriptions(id) ON DELETE SET NULL,
  CONSTRAINT fk_pay_plan FOREIGN KEY (plan_id)
    REFERENCES plans(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Idempotency: the webhook handler transitions status pending -> paid
-- exactly once per doku_invoice_number:
--   UPDATE payments SET status='paid', paid_at=NOW(3), ...
--   WHERE doku_invoice_number = ? AND status = 'pending';
-- If affected rows = 0, the notification is a duplicate — ACK and skip
-- extending the subscription.

-- ---------------------------------------------------------------------
-- In-app notifications (only channel in v1)
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL,
  run_id     BIGINT UNSIGNED NULL,
  type       ENUM('run_stalled','task_failed','run_completed',
                  'sub_expiring','sub_expired') NOT NULL,
  title      VARCHAR(160)    NOT NULL,
  body       VARCHAR(500)    NULL,
  read_at    DATETIME(3)     NULL,
  created_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_notif_user_unread (user_id, read_at, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_run FOREIGN KEY (run_id)
    REFERENCES runs(id) ON DELETE CASCADE
) ENGINE=InnoDB;
