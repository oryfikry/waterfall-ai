# Pre-M2 Design: LLM Engine, Error Handling, SQLite Dev Patch

## Context
The Waterfall AI is entering M2 (PRD Engine) soon. Before that, three foundation items must be solid:
1. LLM integration with OpenAI-compatible provider support and runtime CMS config.
2. Dynamic/centralized error handling in the Elysia API.
3. Working SQLite local development support.

## 1. LLM Engine — OpenAI-Compatible, CMS-Configurable

### Decision
Use the official **`openai`** npm package (Approach A). It is simple, well-tested with Bun, and gives full control over request/response formatting for OpenAI-compatible endpoints.

### Runtime Config (stored in `app_settings`)
| Setting key | Type | Purpose |
|---|---|---|
| `llm.provider` | string | `"openai"` for now; extensibility hook |
| `llm.baseUrl` | string | Optional custom base URL for OpenAI-compatible APIs |
| `llm.model` | string | Model name, e.g. `"gpt-4o-mini"` |
| `llm.apiKey` | string | API key (will be encrypted at rest in a future hardening pass) |
| `llm.maxRetries` | number | Retry count for transient failures |

### Service API
```ts
// apps/api/src/lib/llm.ts
export async function generateText(
  messages: LlmMessage[],
  options?: Partial<LlmOptions>,
): Promise<LlmResult>
```

- Reads current config from `app_settings`.
- Instantiates `OpenAI({ baseURL, apiKey })`.
- Calls `chat.completions.create` with the configured model.
- Returns normalized `{ text, usage, finishReason, model }`.
- Throws `LlmError` on failure (rate limit, auth, timeout, etc.).

### Extensibility
The config shape leaves room for future providers by keeping `provider` as a discriminator and wrapping provider-specific instantiation in a small factory.

## 2. Dynamic / Centralized Error Handling

### Goal
Replace manual `set.status = 401; return { error: ... }` with a consistent, centralized error layer.

### Error Shape
```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required",
    "details": null
  }
}
```

### Implementation
- Define `AppError` base class and domain subclasses (`UnauthorizedError`, `ValidationError`, `NotFoundError`, `LlmError`, `RateLimitError`).
- Add a global Elysia error plugin (`apps/api/src/middleware/error.ts`) registered early in `index.ts`:
  - `onError` handler maps error instances to status codes and JSON responses.
  - Unexpected errors return `INTERNAL_ERROR` (500) and are logged with request context.
  - Elysia validation errors map to `VALIDATION_ERROR` (422).
- Route handlers throw domain errors; middleware derives `user` throws `UnauthorizedError` instead of returning 401 manually.

## 3. SQLite Local Dev Patch

### Current Problem
`packages/db/src/client.ts` hardcodes MySQL and exports `sqlite = undefined`. Local dev with `DB_DIALECT=sqlite` does not work.

### Fix
- Detect `DB_DIALECT`.
- For `sqlite`: import `@libsql/client`, create a local file client using `DATABASE_URL` (e.g. `file:./data/waterfall_dev.db`), and create a Drizzle SQLite client.
- Export `db`, `pool` (undefined for SQLite), `dialect`, and `sqlite` client consistently.
- Update `packages/db/src/index.ts` re-exports if needed.
- Verify `bun run db:use:sqlite && bun run --cwd apps/api dev` works.

## Out of Scope
- Encryption at rest for `llm.apiKey` (future hardening).
- Streaming LLM responses (M2 may need it; add when required).
- Admin CMS UI for editing settings (M6; for now settings can be seeded/updated directly in DB).

## Success Criteria
- [ ] `generateText` succeeds against an OpenAI-compatible endpoint using config from `app_settings`.
- [ ] All API errors return the consistent JSON shape and correct status codes.
- [ ] `bun run dev` works with `DB_DIALECT=sqlite` without MySQL running.
