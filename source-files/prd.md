# Product Requirements Document — The Waterfall AI

| Field | Value |
|---|---|
| Product Name | The Waterfall AI |
| Document Version | 1.2 (Draft) — added Admin CMS, quotas, plans & DOKU payments; open questions resolved |
| Last Updated | 2026-07-07 |
| Status | Draft — pending stakeholder review |
| Owner | TBD |

---

## 1. Overview

### 1.1 Summary
The Waterfall AI is a web platform that generates high-quality, agent-ready Product Requirements Documents (PRDs). Instead of a user hand-writing a long prompt for an AI coding agent, the platform interviews the user, resolves ambiguity, produces a structured PRD, breaks it down into milestones and todos, and outputs a **trackable prompt** the user can paste into any AI agent. The agent then executes work **task by task** — not in one shot — by communicating with The Waterfall AI's API, which feeds the next task only after the previous one is completed. All progress is visible in a live dashboard.

The name reflects the core mechanic: work flows downward through sequential, gated stages, like a waterfall.

### 1.2 Problem Statement
1. Users write vague, one-shot prompts to AI agents, producing low-quality, hallucinated, or incomplete output ("AI slop").
2. AI agents attempting large tasks in a single pass lose context, skip testing, and drift from requirements.
3. There is no visibility: once a prompt is pasted into an agent, the user cannot track what was actually done against what was planned.

### 1.3 Solution
1. **Guided PRD generation** — the platform asks clarifying questions whenever the user's input is ambiguous, and refuses to invent unstated requirements.
2. **Task-gated execution** — the generated prompt instructs the agent to fetch one task at a time from the platform API and report completion before receiving the next.
3. **Traceability** — every copied prompt embeds a hashed run ID + token, linking agent activity back to a dashboard where progress is tracked in real time.

### 1.4 Goals
- G1: Reduce time from idea → agent-ready PRD to under 10 minutes.
- G2: ≥ 90% of generated PRDs include explicit acceptance criteria and testing requirements (unit + E2E) per feature.
- G3: Zero-hallucination policy: the generator never fabricates requirements; ambiguity always triggers a clarifying question.
- G4: Full run observability: every task's status (pending / in progress / done / failed) is visible on the dashboard within seconds of the agent reporting.

### 1.5 Non-Goals (v1)
- Hosting or running AI agents ourselves (the user brings their own agent: Claude Code, Cursor, etc.).
- Code review or automated verification of the agent's actual code output.
- Multi-user team collaboration / roles & permissions (single-user accounts in v1; the only role split is user vs. platform admin).
- Multi-agent support per run (parallel unblocked tasks) — deferred to v2.
- Notification channels beyond in-app (email/push deferred).
- Mobile app (responsive web only).

---

## 2. Users & Personas

| Persona | Description | Primary Need |
|---|---|---|
| Solo developer / indie hacker | Uses AI coding agents daily | Fast, structured PRDs; agent doesn't go off-rails |
| Product manager | Writes specs but doesn't code | Turn rough ideas into a rigorous PRD; hand off to eng/agents |
| Freelancer / agency dev | Juggles multiple client projects | Track multiple agent runs per project from one dashboard |

---

## 3. Functional Requirements

### 3.1 PRD Generation (F-01)

**Description:** User describes their product idea in free text. The platform generates a complete, structured PRD.

**Requirements:**
- FR-01.1: Accept free-text product description (min 30 chars, max 10,000 chars).
- FR-01.2: **Ambiguity detection.** Before generating, the system analyzes the input. If required information is missing or ambiguous (target users, tech stack, auth model, data model, success criteria, etc.), it asks the user targeted clarifying questions via an interactive Q&A step. It must NOT guess or silently fill gaps.
- FR-01.3: **Anti-slop / anti-hallucination rules** enforced in the generation pipeline:
  - Never invent features, integrations, or constraints the user did not state or confirm.
  - Every requirement must trace back to user input or an answered clarifying question.
  - No filler sections, no vague language ("robust", "seamless") without measurable criteria.
- FR-01.4: Generated PRD must include, per feature: description, acceptance criteria, edge cases, and **required tests — unit tests always; E2E tests where the feature has a user-facing flow**.
- FR-01.5: Generation supports regeneration of individual sections without regenerating the whole document.

**Acceptance Criteria:**
- Given an ambiguous input, the user is shown clarifying questions before any PRD is produced.
- Given a complete input, a PRD is produced with all mandatory sections and testing requirements per feature.

### 3.2 PRD Viewer & Review (F-02)

**Description:** User can read, review, and edit the generated PRD before exporting.

**Requirements:**
- FR-02.1: Rendered markdown viewer with section navigation (table of contents sidebar).
- FR-02.2: Inline editing per section (edit → save → version bump).
- FR-02.3: Review state machine: `Draft → In Review → Approved`. Only an **Approved** PRD can generate a trackable prompt.
- FR-02.4: Version history: each save creates a new version; user can view and restore previous versions.

**Acceptance Criteria:**
- A user cannot copy the trackable prompt or download the file while the PRD is in `Draft`.
- Restoring a version creates a new version (history is never destroyed).

### 3.3 Todo & Milestone Breakdown (F-03)

**Description:** From an approved PRD, the platform generates a hierarchical execution plan.

**Requirements:**
- FR-03.1: Structure: `Milestone → Task (todo) → Acceptance criteria + required tests`.
- FR-03.2: Tasks are ordered sequentially by `sort_order` (waterfall: task N+1 is blocked until task N is done). v1 supports strict linear ordering only; complex dependency graphs are deferred to v2.
- FR-03.3: Each task includes a "definition of done" that requires passing unit tests, and E2E tests when applicable.
- FR-03.4: User can reorder, edit, add, delete, split, or merge tasks before starting a run.
- FR-03.5: The final task of every run is an automatically added **"Full test suite & regression pass"** task.

**Acceptance Criteria:**
- Breakdown UI renders milestones as collapsible groups with tasks inside.
- Dependency order is preserved when exported to the run plan.

### 3.4 Export: Download & Copy (F-04)

**Requirements:**
- FR-04.1: Download the PRD as `prd.md` (raw markdown file).
- FR-04.2: Copy PRD content to clipboard (markdown).
- FR-04.3: Copy **trackable agent prompt** to clipboard (see F-05). This is distinct from copying the PRD text.

### 3.5 Agent Handoff: MCP Connection & Trackable Prompt (F-05)

**Description:** The handoff artifact the user gives their AI agent. Two delivery modes ship in v1:

**Mode A — MCP connection (primary).** The platform exposes an MCP server (Streamable HTTP). The user copies a generated MCP config snippet (server URL + run-scoped token) into their agent's MCP settings, then pastes a short kickoff prompt. The agent drives the run through MCP tools:
- `get_next_task` → returns exactly one unblocked task (idempotent)
- `complete_task(task_id, summary, test_results)` → marks done, unlocks the next
- `fail_task(task_id, reason)` → marks failed; run pauses for user review
- `get_run_status` → progress overview

**Mode B — Trackable HTTP prompt (fallback).** For agents without MCP support, a longer prompt embeds the REST protocol directly (same endpoints as F-06).

**Requirements:**
- FR-05.1: Both artifacts embed:
  - `run_id` — a hashed, non-guessable identifier for this run.
  - `run_token` — a scoped, expiring bearer token (MCP Authorization header in Mode A; inline in Mode B).
- FR-05.2: The kickoff prompt (Mode A) and full prompt (Mode B) instruct the agent to loop: fetch one task → implement it including required unit/E2E tests → report completion with test results → repeat until `run_complete`.
- FR-05.3: The agent is never shown future tasks; one-task-at-a-time is enforced server-side, so the agent cannot work ahead or one-shot the project.
- FR-05.4: Tokens are:
  - Scoped to a single run.
  - Expiring (default 7 days, user-configurable 1–30 days).
  - Revocable from the dashboard at any time.
  - Stored server-side only as a hash (never in plaintext at rest).
- FR-05.5: Regenerating the MCP config or prompt rotates the token and invalidates the previous one.

**Acceptance Criteria:**
- An agent configured with the copied MCP snippet successfully lists the four tools and receives task 1 via `get_next_task`.
- A copied Mode B prompt pasted into a fresh agent session authenticates and receives task 1 over REST.
- A revoked or expired token returns `401` (REST) / tool error (MCP) and the run is marked `stalled` on the dashboard.

### 3.6 Run Orchestration API (F-06)

**Description:** The server-side engine that feeds tasks to the agent one at a time.

**Requirements:**
- FR-06.1: `GET /next-task` returns the lowest-order incomplete, unblocked task. If a task is already `in_progress`, it returns that same task (idempotent).
- FR-06.2: `POST /complete` requires: task summary (what was done), list of files changed (optional), and test results (pass/fail counts). A task cannot be completed with failing tests unless the user manually overrides from the dashboard.
- FR-06.3: State transitions: `pending → in_progress → done` (or `→ failed`). Fetching a task moves it to `in_progress`. When a task fails, the run transitions `running → paused` and awaits user action (retry, edit, or skip) from the dashboard.
- FR-06.4: Rate limiting per token (e.g., 60 requests/min) and full audit log of every call — REST and MCP tool calls both write to the same audit log.
- FR-06.5: The MCP server (Mode A) and REST endpoints (Mode B) are thin transports over the same run engine and state machine; behavior is identical across both.

### 3.7 Dashboard & Run Tracking (F-07)

**Requirements:**
- FR-07.1: Project list → run list → run detail.
- FR-07.2: Run detail shows: progress bar (% tasks done), milestone/task tree with live statuses, per-task completion summaries and reported test results, timestamps, and the full API/MCP audit log.
- FR-07.2a: **Success/failure visibility.** Every task is clearly badged `done` or `failed` with counts surfaced at run level (e.g., "14 done · 2 failed · 5 pending"). Failed tasks show the agent-reported reason and failing test output, and the run pauses on failure until the user retries, edits, or skips the task. Test results are agent-self-reported in v1 and are labeled as such in the UI.
- FR-07.3: Run controls: pause (API returns `paused` to the agent), resume, cancel, revoke token, regenerate prompt.
- FR-07.4: Status auto-refresh (polling every 5s in v1; SSE is a v2 candidate).
- FR-07.5: Stalled-run detection: if no agent activity for a configurable window (default 30 min while `in_progress`), the run is flagged `stalled` and the user is notified in-app.

### 3.8 Authentication & Accounts (F-08)

- FR-08.1: Email/password + OAuth (Google, GitHub) sign-in.
- FR-08.2: All projects, PRDs, and runs are scoped to the owning user.
- FR-08.3: Roles: `user` (default) and `admin` (platform staff; grants access to the Admin CMS).

### 3.9 Plans & Usage Quotas (F-09)

**Description:** Feature limits enforced per plan, configurable at runtime from the Admin CMS.

**Requirements:**
- FR-09.1: **Free tier default: 3 PRD generations per rolling 7-day window.** The limit value is a setting, not a constant — admins can change it from the CMS without a deploy.
- FR-09.2: Quota counts **generation events** (logged at generation time), not surviving PRD rows — deleting a PRD does not refund quota.
- FR-09.3: When quota is exhausted, the generate action is blocked with a clear message showing when the next slot frees up, plus an upgrade CTA.
- FR-09.4: Plan limits are stored per plan as structured config (e.g., PRDs/week, max concurrent runs, max token lifetime) and read at enforcement points; changing a plan's limits applies to all its subscribers immediately.
- FR-09.5: Auto-advance is the **default** run behavior; users can toggle to a human-approval gate per run from the dashboard (run setting, not plan-gated).

### 3.10 Admin CMS (F-10)

**Description:** Internal dashboard for platform admins.

**Requirements:**
- FR-10.1: Settings management: edit runtime settings (free-tier weekly PRD limit, default stall window, default token lifetime) with an audit trail of who changed what, when, and from → to values.
- FR-10.2: Plan management: create/edit plans (name, monthly/yearly price in IDR, limits JSON, active flag).
- FR-10.3: User management: search users, view their plan/usage/runs, suspend accounts, grant complimentary Pro.
- FR-10.4: Payments view: list DOKU transactions with status, filter by user/date, and manually reconcile edge cases.
- FR-10.5: Admin routes require `admin` role; all admin mutations are logged.

### 3.11 Subscriptions & Payments — DOKU (F-11)

**Description:** Paid membership via DOKU (Indonesian payment gateway). **Built last** (final milestone) — the platform launches free-tier-only first.

**Requirements:**
- FR-11.1: Checkout via DOKU hosted payment page (DOKU Checkout), supporting local channels: QRIS, virtual accounts, e-wallets, and cards.
- FR-11.2: Billing model: **prepaid periods**, not card-on-file auto-renewal — QRIS/VA/e-wallet payments are one-time by nature, so a payment purchases a fixed period (1 month or 12 months). In-app reminders prompt renewal before expiry; on expiry the account gracefully downgrades to Free (data retained, quotas re-applied).
- FR-11.3: Payment confirmation via DOKU server-to-server notification (webhook) with signature verification; the webhook is the source of truth for activating/extending a subscription. UI redirect alone never activates a plan.
- FR-11.4: Every transaction stored with DOKU invoice number, channel, amount, status, and raw notification payload for reconciliation.
- FR-11.5: Idempotent webhook handling (duplicate notifications must not double-extend a subscription).

**Acceptance Criteria:**
- A successful QRIS payment activates Pro within seconds of DOKU's notification, verified by signature.
- A tampered or unsigned notification is rejected and logged.
- An expired Pro account can still view all its data but is quota-limited as Free.

### 3.12 In-App Notifications (F-12)

- FR-12.1: In-app notification center (bell icon) — the only channel in v1.
- FR-12.2: Notification triggers: run stalled, task failed (run paused), run completed, subscription expiring in 7/1 days, subscription expired.
- FR-12.3: Unread badge count; mark-as-read individually or all.

---

## 4. Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-1 | PRD generation completes in < 60s for typical inputs; UI streams progress. |
| NFR-2 | Run API p95 latency < 300ms (excluding generation endpoints). |
| NFR-3 | All tokens hashed at rest (SHA-256 or better); TLS everywhere; secrets never logged. |
| NFR-4 | Availability target 99.5% for the run API (agents depend on it mid-run). |
| NFR-5 | WCAG 2.1 AA accessibility for the dashboard. |
| NFR-6 | Responsive layout (desktop-first, usable on tablet/mobile). |

---

## 5. Technical Specification

### 5.1 Tech Stack & Architecture
| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router, TypeScript) on Bun |
| Backend API + MCP server | Elysia.js (TypeScript) on Bun |
| Runtime & deployment | Bun in Docker containers (separate `web` and `api` services, docker-compose for local dev) |
| Styling | Tailwind CSS + shadcn/ui |
| Database | MySQL (via Drizzle ORM — Bun-friendly; Prisma also works) |
| LLM provider | Anthropic API (PRD generation & task breakdown), called from the Elysia backend |
| Auth | Better Auth or Auth.js on the frontend; backend validates sessions/tokens |
| Theme | Background color `#effaf4` (soft mint) as the app-wide base background; shadcn/ui theme tokens derived from it |

**Service split:** Next.js serves the UI only and talks to the Elysia API. The Elysia service owns all business logic: PRD generation pipeline, run engine, REST endpoints, and the MCP server endpoint (`/mcp`, Streamable HTTP transport via `@modelcontextprotocol/sdk` mounted in Elysia). Agent traffic (MCP + REST) never touches the Next.js container.

### 5.2 Data Model (high level)

- **users** (id, email, name, role [user|admin], auth fields, created_at)
- **projects** (id, user_id, name, description, created_at)
- **prds** (id, project_id, status [draft|in_review|approved], current_version, created_at)
- **prd_versions** (id, prd_id, version, content_md, created_at)
- **prd_generation_events** (id, user_id, prd_id, created_at) — quota accounting
- **runs** (id [hashed public id], prd_version_id, status [ready|running|paused|stalled|completed|cancelled], token_hash, token_expires_at, auto_advance, created_at)
- **milestones** (id, run_id, title, order)
- **tasks** (id, milestone_id, title, description, acceptance_criteria, required_tests, order, status [pending|in_progress|done|failed|skipped], completion_summary, test_results_json, completed_at)
- **api_audit_log** (id, run_id, transport [rest|mcp], action, status_code, ip, created_at)
- **app_settings** (key, value_json, updated_by) + **app_settings_audit**
- **plans** (id, code, name, price_idr_monthly, price_idr_yearly, limits_json, is_active)
- **subscriptions** (id, user_id, plan_id, status, period_start, period_end)
- **payments** (id, user_id, subscription_id, doku_invoice_number, channel, amount_idr, status, raw_notification_json, paid_at)
- **notifications** (id, user_id, type, title, body, read_at, created_at)

### 5.3 Key API Endpoints

**Agent-facing (run-token auth, served by Elysia):**
- `POST /mcp` — MCP server (Streamable HTTP); tools: `get_next_task`, `complete_task`, `fail_task`, `get_run_status`
- `GET  /api/v1/runs/{run_id}/next-task`
- `POST /api/v1/runs/{run_id}/tasks/{task_id}/complete`
- `POST /api/v1/runs/{run_id}/tasks/{task_id}/fail`

**App-facing (session auth):**
- `POST /api/prds/generate` · `POST /api/prds/{id}/clarify` · `PATCH /api/prds/{id}/sections/{sectionId}`
- `POST /api/prds/{id}/approve` · `POST /api/runs` (creates run + breakdown) · `POST /api/runs/{id}/handoff` (generate/rotate MCP config + trackable prompt; rotates token)
- `POST /api/runs/{id}/pause|resume|cancel|revoke-token`

**Admin (admin role, served by Elysia):**
- `GET/PATCH /api/admin/settings` · `GET /api/admin/settings/audit`
- `GET/POST/PATCH /api/admin/plans` · `GET /api/admin/users` · `POST /api/admin/users/{id}/suspend|grant-plan`
- `GET /api/admin/payments`

**Billing (session auth + DOKU webhook):**
- `POST /api/billing/checkout` (creates DOKU Checkout session) · `GET /api/billing/subscription`
- `POST /api/webhooks/doku` (signature-verified, idempotent; public endpoint)

### 5.4 Testing Requirements (for this platform itself)
- Unit tests: all API route handlers, token generation/validation, task state machine, ambiguity-detection logic. Target ≥ 80% coverage on core modules.
- Integration tests: run lifecycle (create → fetch → complete → next → run_complete) against a test MySQL instance.
- E2E tests (Playwright): sign in → create project → generate PRD (with clarifying Q&A) → approve → breakdown → copy prompt → simulate agent API loop → verify dashboard reflects progress → download `prd.md`.
- CI gate: no merge with failing tests.

---

## 6. User Flow (happy path)

1. Sign in → create project.
2. Describe the product idea in free text.
3. Answer clarifying questions (if the system detects ambiguity).
4. Review generated PRD → edit sections as needed → mark **Approved**.
5. Platform generates milestone/todo breakdown → user adjusts if needed.
6. Click **Connect Agent** → copy MCP config snippet + kickoff prompt (or copy the fallback trackable prompt / **Download prd.md**).
7. Add the MCP server to the agent (e.g., Claude Code), paste the kickoff prompt.
8. Agent loops via MCP tools: `get_next_task` → implement + test → `complete_task` → next task.
9. User watches live progress on the dashboard; pauses/revokes if needed.
10. Run completes; dashboard shows full history and test results per task.

---

## 7. Milestones (build plan for The Waterfall AI itself)

| # | Milestone | Scope |
|---|---|---|
| M1 | Foundation | Docker-compose (Bun): Next.js web + Elysia api + MySQL; schema, auth, project CRUD |
| M2 | PRD Engine | Free-text intake, ambiguity Q&A, PRD generation with anti-hallucination rules, section editing, versioning, approval flow |
| M3 | Breakdown & Export | Milestone/todo generation, breakdown editor, download `prd.md`, copy PRD |
| M4 | Run Orchestration | Run engine + state machine, hashed run ID + token, REST agent API **and MCP server** (`get_next_task` / `complete_task` / `fail_task` / `get_run_status`), rate limiting, audit log, handoff artifacts (MCP config + fallback prompt) |
| M5 | Dashboard | Run tracking UI with success/failed task badging, live status polling, run controls (pause/resume/cancel/revoke), auto-advance toggle (default on), stalled detection, pause-on-failure flow, in-app notifications |
| M6 | Admin CMS & Quotas | Admin role, runtime settings (free-tier weekly PRD limit, default 3/week), settings audit trail, plan/limit config, user management, quota enforcement + generation-event logging |
| M7 | Hardening & Beta Launch | Full unit/integration/E2E suite, security review of token flow, accessibility pass, beta launch (free tier only) |
| M8 | Monetization (last) | DOKU Checkout integration (QRIS/VA/e-wallet/cards), prepaid subscription periods, signature-verified idempotent webhook, renewal reminders, graceful downgrade, admin payments view |

---

## 8. Success Metrics

- Activation: % of new users who approve a PRD within first session (target ≥ 50%).
- Run completion rate: % of started runs that reach `completed` (target ≥ 60% at beta).
- Time-to-prompt: median minutes from first input to copied agent prompt (target < 10 min).
- Clarification quality: % of PRDs approved without manual section rewrites (target ≥ 70%).

---

## 9. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Token leakage — Mode B prompt contains a token in plaintext | Prefer Mode A (MCP config keeps the token out of chat context); scope tokens to one run, expire them, hash at rest, one-click revoke, rotate on regeneration |
| Agent ignores the loop protocol and one-shots the project | One-task-at-a-time is enforced server-side; the agent can never see future tasks, in either transport |
| Agent falsely reports tests as passing | v1 accepts self-reported results but displays them transparently: every task is badged **done/failed** on the dashboard with reported test output, labeled "agent-reported"; runs pause on failure for user review. v2: structured test output / CI verification |
| LLM generation cost spikes | Cache clarifying-question analysis; per-user generation quotas |
| Long-running agent sessions lose the token | Idempotent `next-task` endpoint; prompt includes recovery instructions |

---

## 10. Resolved Decisions (from v1.0 open questions)

| # | Decision |
|---|---|
| 1 | Free tier: **3 PRD generations per rolling week**, value adjustable from the Admin CMS. Paid membership ships **last** (M8) via **DOKU** (Indonesia). Pricing proposal in §11. |
| 2 | Agent coverage: MCP (Mode A) documented for Claude Code, Cursor, Windsurf, Cline; the trackable HTTP prompt (Mode B) covers all other agents. |
| 3 | **Auto-advance is the default**; users can switch a run to a human-approval gate from the dashboard. |
| 4 | Multi-agent support per run → **v2**. |
| 5 | Stalled-run notifications: **in-app only** for v1. |

## 11. Pricing (Proposal — pending final confirmation)

| | Free | Pro |
|---|---|---|
| Price | Rp 0 | **Rp 99.000/month** or **Rp 990.000/year** (2 months free) |
| PRD generations | 3 / week (CMS-adjustable) | Unlimited* (fair use: soft cap 100/week, CMS-adjustable) |
| Concurrent active runs | 1 | 10 |
| Run token lifetime | up to 7 days | up to 30 days |
| PRD version history | last 5 versions | unlimited |
| Section regeneration | ✓ | ✓ (priority queue) |
| MCP + HTTP handoff | ✓ | ✓ |
| Support | community | priority in-app |

**Rationale:** Rp 99k (~US$6) is a proven price anchor for Indonesian dev/prosumer SaaS — meaningfully cheaper than global AI subscriptions (~Rp 300k+/mo) while high enough that ~200 Pro users cover realistic LLM + infra costs. Yearly at 10× monthly rewards prepayment, which matters because DOKU's local channels (QRIS/VA/e-wallet) are one-time payments, making prepaid periods the natural billing model. A future **Team** tier (multi-agent runs, shared projects) can launch with v2 at ~Rp 249k/user/month.

\* Pro "unlimited" generation is governed by a fair-use soft cap configured in `plans.limits_json.prd_weekly`. Exceeding the cap does not block generation in v1; instead, the user sees an in-app warning and the event is flagged for admin review.

**Complimentary Pro:** Admins can grant `comp` subscriptions from the Admin CMS at no charge. Comp subscriptions behave identically to paid Pro except no payment record is created.

**Launch tactic:** early-bird Pro at Rp 69k/month locked for 12 months for the first cohort of beta users.

## 12. Remaining Open Questions

1. Final pricing sign-off (numbers above are a proposal).
2. Fair-use ceiling for Pro "unlimited" PRD generation (proposed soft cap: 100/week).
3. Grace period length after Pro expiry before quota downgrade (proposed: 3 days).
