# M2 PRD Engine Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans task-by-task.

**Goal:** Build production-ready v1 of the PRD generation pipeline: batch clarifications, explicit section editing, version snapshots, and approval flow.

**Architecture:** Add a `prd_sections` table; implement LLM prompts and a pipeline service; expose `/api/prds/generate`, `/clarify`, `/sections/:id`, `/approve`, and `/:id` endpoints; build Next.js project-detail and PRD-editor pages.

**Tech Stack:** Bun, Elysia, Next.js App Router, Drizzle ORM (MySQL + SQLite), Better Auth, Tailwind, OpenAI-compatible LLM.

## Global Constraints

- No `as any` / `@ts-ignore`.
- Use `AppError` hierarchy and global handler.
- Schema changes in both `schema/mysql.ts` and `schema/sqlite.ts`; generate both migrations.
- Code must typecheck in both `DB_DIALECT=sqlite` and `DB_DIALECT=mysql`.
- Quota consumed at intake; refunded only on server error.
- Tests: unit tests for helpers; API tests through Elysia app.

---

## Task 1: Add `prd_sections` table and migrations

**Files:**
- Modify: `packages/db/src/schema/mysql.ts`
- Modify: `packages/db/src/schema/sqlite.ts`
- Create: `packages/db/drizzle/mysql/0001_*.sql`
- Create: `packages/db/drizzle/sqlite/0001_*.sql`

Add `prdSections` table with `id`, `prdId`, `title`, `contentMd`, `sortOrder`, `status` (draft|approved), timestamps, and unique index on `(prdId, sortOrder)`. Add `sections: many(prdSections)` relation to `prdsRelations`. Generate migrations for both dialects and run the SQLite migration.

**Verify:** `bun run typecheck` passes in both dialects; `bun run --cwd packages/db migrate` succeeds.

**Commit:** `feat(db): add prd_sections table and migrations`

---

## Task 2: LLM JSON extraction helper

**Files:**
- Create: `apps/api/src/lib/llm-json.ts`
- Create: `apps/api/src/lib/llm-json.test.ts`

Implement `extractJson<T>(text: string): T` that finds the first JSON object/array, parses it, and throws `LlmError` on failure. Test with surrounding text, arrays, missing JSON, and invalid JSON.

**Verify:** `bun run --cwd apps/api test src/lib/llm-json.test.ts` passes.

**Commit:** `feat(api): add LLM JSON extraction helper`

---

## Task 3: PRD prompt library

**Files:**
- Create: `apps/api/src/lib/prd-prompts.ts`

Implement:
- `ambiguityAnalysisPrompt(description)` → returns messages; expected JSON `{ isComplete: boolean, questions: [{ id, question }] }`.
- `prdGenerationPrompt(description, clarifications)` → returns messages; expected JSON `{ title, sections: [{ title, contentMd }] }`.

Prompts must enforce anti-hallucination rules: no invented requirements, acceptance criteria per feature, required tests, no vague filler.

**Verify:** `bun run --cwd apps/api typecheck` passes.

**Commit:** `feat(api): add PRD generation prompts`

---

## Task 4: PRD pipeline service

**Files:**
- Create: `apps/api/src/lib/prd.ts`

Implement functions:
- `analyzeAmbiguity(description)`
- `generatePrdSections(description, clarifications)`
- `createPrd(projectId, userId, title, description)`
- `saveClarifyingQuestions(prdId, questions)`
- `saveSections(prdId, sections)`
- `updateSection(sectionId, title, contentMd)`
- `snapshotVersion(prdId)` — assembles full markdown from sections, inserts into `prd_versions`, bumps `prds.currentVersion`
- `approvePrd(prdId)` — snapshots version and sets status to approved
- `getPrdWithSections(prdId)` — returns PRD with sections and clarifications

**Verify:** typecheck passes in both dialects.

**Commit:** `feat(api): add PRD pipeline service`

---

## Task 5: PRD API routes

**Files:**
- Modify: `apps/api/src/routes/prds.ts`
- Modify: `apps/api/src/routes/prds.test.ts`

Refactor `/api/prds/generate` to:
1. Validate project ownership and consume quota.
2. Run ambiguity analysis.
3. If incomplete: create PRD, save questions, return `201 { id, status: "draft", clarifications }`.
4. If complete: generate sections, save them, return `201 { id, status: "draft", title, sections }`.
5. Refund quota on server error.

Add:
- `POST /api/prds/:id/clarify` — answer questions, generate sections.
- `PATCH /api/prds/:id/sections/:sectionId` — edit section and snapshot version.
- `POST /api/prds/:id/approve` — approve PRD.
- `GET /api/prds/:id` — fetch PRD with sections and clarifications.

Tests: mock `generateText` to return controlled JSON; verify ambiguous intake returns questions, complete intake returns sections, clarification generates sections, editing bumps version, approval sets status, and quota 429 still works.

**Verify:** `bun run test` passes.

**Commit:** `feat(api): add full PRD generation routes and tests`

---

## Task 6: Project detail page

**Files:**
- Create: `apps/web/src/app/dashboard/projects/[id]/page.tsx`
- Modify: `apps/web/src/components/ProjectList.tsx` (link to project detail)

Page shows project name/description and a list of PRDs with status badges. Button/link to create a new PRD (`/dashboard/projects/[id]/new` or inline form).

Fetch from `/api/projects/[id]/prds` (add this endpoint in `apps/api/src/routes/projects.ts` if it does not exist).

**Verify:** page renders PRDs; typecheck passes.

**Commit:** `feat(web): add project detail page with PRD list`

---

## Task 7: PRD editor page and components

**Files:**
- Create: `apps/web/src/app/dashboard/prds/[id]/page.tsx`
- Create: `apps/web/src/components/PrdEditor.tsx`
- Create: `apps/web/src/components/SectionList.tsx`
- Create: `apps/web/src/components/SectionEditor.tsx`
- Create: `apps/web/src/components/ClarificationDialog.tsx`

PRD editor page:
- Fetches `/api/prds/:id`.
- If clarifications exist with empty answers, show `ClarificationDialog`.
- Shows `SectionList` sidebar and `SectionEditor` for the selected section.
- Section editor has markdown textarea and preview; PATCH on save.
- "Approve PRD" button calls `POST /api/prds/:id/approve`.

**Verify:** typecheck passes; manual smoke test shows editor UI.

**Commit:** `feat(web): add PRD editor with sections and approval`

---

## Task 8: Final verification

Run:
```bash
bun run db:use:sqlite
bun run typecheck
bun run test
```

Expected: all typechecks pass; all tests pass.

Then run MySQL typecheck:
```bash
bun run db:use:mysql
DB_DIALECT=mysql bun run --cwd apps/api typecheck
```

Expected: no errors.

---

## Spec Coverage Check

| Spec Requirement | Task |
|---|---|
| Explicit `prd_sections` table | Task 1 |
| Batch clarifying questions | Tasks 3, 4, 5 |
| PRD generation with anti-hallucination rules | Tasks 3, 4, 5 |
| Section editing with version bump | Tasks 1, 4, 5, 7 |
| Approval flow | Tasks 4, 5, 7 |
| Web UI for project → PRD → editor | Tasks 6, 7 |
| Tests | Tasks 2, 5, 8 |
