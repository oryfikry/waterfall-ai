# M2 Design — PRD Engine

> Scope: production-ready v1 of the PRD generation pipeline, section editing, versioning, and approval flow.

## 1. Data model additions

### 1.1 `prd_sections` table
Add a new table to both MySQL and SQLite schemas:

```ts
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
```

MySQL variant uses `mysqlTable` with equivalent column types.

### 1.2 Updates to existing tables
- `prds.status`: keep `draft | in_review | approved`. In v1 the flow is `draft → approved`; `in_review` is available in the schema but is not a required gate.
- `prd_versions`: remains the snapshot of the full PRD at approval time and on every section edit. Version numbers increment on each snapshot.
- `prd_clarifications`: already exists; will store batch questions and answers.

### 1.3 Migrations
After updating both `packages/db/src/schema/mysql.ts` and `packages/db/src/schema/sqlite.ts`, generate and commit Drizzle migrations for both dialects:
```bash
bun run db:generate      # MySQL
bun run db:generate:sqlite # SQLite
```

## 2. API endpoints

### 2.1 Intake & ambiguity detection
`POST /api/prds/generate` (refactor existing route)

Request:
```json
{
  "projectId": 1,
  "description": "..."
}
```

Behavior:
1. Validate project ownership.
2. Consume quota (`consumePrdQuota`).
3. Call LLM with an ambiguity-analysis prompt that returns JSON:
   ```json
   {
     "isComplete": false,
     "questions": [
       { "id": "q1", "question": "Who is the target user?" }
     ]
   }
   ```
4. If `isComplete === false`:
   - Create a `prds` row in status `draft`.
   - Insert `prd_clarifications` rows with empty `answer`.
   - Quota is **not** refunded: the intake counts as a generation event and clarifications are part of the flow.
   - Return `{ prdId, status: "draft", clarifications: [...] }`.
5. If `isComplete === true`:
   - Generate PRD sections via LLM.
   - Create `prds` row and `prd_sections` rows.
   - Return `{ prdId, status: "draft", sections: [...] }`.

### 2.2 Answer clarifying questions
`POST /api/prds/:id/clarify`

Request:
```json
{
  "answers": [
    { "questionId": 1, "answer": "..." }
  ]
}
```

Behavior:
1. Validate ownership; PRD must be in status `draft`.
2. Update `prd_clarifications` with answers.
3. Generate PRD sections via LLM, using original description + all Q&A.
4. Insert `prd_sections`.
5. Return `{ prdId, status: "draft", sections: [...] }`.

### 2.3 Section editing
`PATCH /api/prds/:id/sections/:sectionId`

Request:
```json
{
  "title": "...",
  "contentMd": "..."
}
```

Behavior:
1. Validate ownership.
2. Update the section; bump `prd.currentVersion` and create a new `prd_versions` snapshot containing the assembled full markdown.
3. Return the updated section and version number.

### 2.4 Approve PRD
`POST /api/prds/:id/approve`

Behavior:
1. Validate ownership; PRD must be `draft` or `in_review`.
2. Set `prds.status = "approved"`, `prds.approvedAt = now`, `prd_versions` snapshot for the approved version.
3. Return the approved PRD.

## 3. LLM pipeline

### 3.1 Ambiguity analysis prompt
System prompt instructs the model to return only JSON with `isComplete` and `questions`. No guessing; if information is missing, ask targeted questions about: target users, tech stack, auth model, data model, success criteria, monetization, integrations.

### 3.2 PRD generation prompt
System prompt instructs the model to return JSON:
```json
{
  "title": "...",
  "sections": [
    { "title": "Overview", "contentMd": "..." },
    { "title": "Functional Requirements", "contentMd": "..." },
    { "title": "Non-Functional Requirements", "contentMd": "..." },
    { "title": "Testing Requirements", "contentMd": "..." }
  ]
}
```

Rules enforced in the prompt:
- Never invent requirements.
- Every requirement must trace to user input or answered clarification.
- Include acceptance criteria and required tests per feature.
- No vague filler without measurable criteria.

### 3.3 JSON extraction
Add a helper `extractJson<T>(text: string): T` that finds the first JSON object/array in the LLM response and parses it. If parsing fails, throw `LlmError`.

## 4. Web UI

### 4.1 Project detail page (`/dashboard/projects/:id`)
- List PRDs for the project with status badges.
- Button to create a new PRD (opens form for description).

### 4.2 PRD editor page (`/dashboard/prds/:id`)
- Left sidebar: list of sections (table of contents).
- Main area: markdown preview of the selected section.
- Edit mode for each section: textarea for markdown.
- Clarification dialog when PRD has unanswered questions.
- "Approve PRD" button (visible when all sections are draft/in_review).

### 4.3 Components
- `PrdEditor`
- `SectionList`
- `SectionEditor`
- `ClarificationDialog`

## 5. Testing strategy

- Unit tests for JSON extraction and prompt helpers.
- API tests for:
  - Intake returns clarifications when ambiguous.
  - Intake generates sections when complete.
  - Clarify endpoint generates sections after answers.
  - Section editing bumps version.
  - Approval transitions status and creates version snapshot.
  - Quota is consumed on intake and refunded only on server error.
- E2E (Playwright) for happy path: create project → describe idea → answer questions → approve PRD.

## 6. Open questions resolved

- Section model: explicit `prd_sections` table.
- Clarification flow: batch questions.
- Quota consumption: at intake; not refunded for clarifications.
- PRD status machine: `draft` (intake/clarify/edit) → `in_review` (optional, can skip in v1) → `approved`.
