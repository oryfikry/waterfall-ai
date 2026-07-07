# Pre-M2 Implementation Plan: LLM Engine, Error Handling, SQLite Dev Patch

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add OpenAI-compatible LLM service with runtime CMS config, centralized dynamic error handling, and working SQLite local dev support before starting M2.

**Architecture:** The Elysia API will host a new `llm.ts` service that reads settings from `app_settings` and calls OpenAI-compatible endpoints. A global error plugin will normalize all API errors. The DB package will switch clients based on `DB_DIALECT`.

**Tech Stack:** Bun, Elysia, Drizzle ORM, `@libsql/client`, `openai` npm package.

---

## File Structure

| File | Responsibility |
|---|---|
| `packages/db/src/client.ts` | Detect dialect and export correct `db`/`pool`/`sqlite` |
| `packages/db/src/client.sqlite.ts` | SQLite-specific Drizzle client (already exists but may need fixes) |
| `packages/db/src/client.mysql.ts` | MySQL-specific Drizzle client (new, extract from current `client.ts`) |
| `packages/db/src/index.ts` | Re-export schema + client |
| `apps/api/src/lib/llm.ts` | OpenAI-compatible LLM service with CMS config |
| `apps/api/src/lib/errors.ts` | Domain error classes |
| `apps/api/src/middleware/error.ts` | Global Elysia error handler plugin |
| `apps/api/src/middleware/auth.ts` | Refactor to throw `UnauthorizedError` |
| `apps/api/src/routes/projects.ts` | Refactor to throw domain errors |
| `apps/api/src/index.ts` | Register error plugin; remove manual error returns |
| `apps/api/src/routes/llm.test.ts` | Tests for LLM service behavior |
| `apps/api/src/middleware/error.test.ts` | Tests for error handler |
| `apps/api/package.json` | Add `openai` dependency |

---

## Task 1: Patch SQLite Local Dev Client

**Files:**
- Modify: `packages/db/src/client.ts`
- Reference: `packages/db/src/client.sqlite.ts`, `packages/db/src/client.mysql.ts`

- [ ] **Step 1: Inspect existing SQLite client file**

Read `packages/db/src/client.sqlite.ts` and `packages/db/src/client.ts`. Note any gaps.

- [ ] **Step 2: Create MySQL-specific client module**

Create `packages/db/src/client.mysql.ts`:

```ts
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

export type Dialect = "mysql";
export const dialect: Dialect = "mysql";

const connectionString =
  process.env.DATABASE_URL ??
  "mysql://waterfall:waterfall@localhost:3306/waterfall_ai";

export const pool = mysql.createPool({
  uri: connectionString,
  connectionLimit: 10,
  enableKeepAlive: true,
});

export const db = drizzle(pool, { schema, mode: "default" });
export type DB = typeof db;

export const sqlite = undefined;
```

- [ ] **Step 3: Rewrite dialect-aware `client.ts`**

Modify `packages/db/src/client.ts`:

```ts
import type { DB as MysqlDB } from "./client.mysql";
import type { DB as SqliteDB } from "./client.sqlite";

export type Dialect = "mysql" | "sqlite";
export const dialect: Dialect =
  process.env.DB_DIALECT === "sqlite" ? "sqlite" : "mysql";

const mod = await (dialect === "sqlite"
  ? import("./client.sqlite")
  : import("./client.mysql"));

export const db: SqliteDB | MysqlDB = mod.db;
export const pool = mod.pool;
export const sqlite = mod.sqlite;
export type DB = SqliteDB | MysqlDB;
```

- [ ] **Step 4: Verify SQLite client file exports the same names**

Ensure `packages/db/src/client.sqlite.ts` exports `db`, `pool` (as `undefined`), `sqlite`, `dialect`, and `DB` type. If it does not, update it to match.

- [ ] **Step 5: Test local SQLite dev**

Run:
```bash
bun run db:use:sqlite
DB_DIALECT=sqlite bun run --cwd apps/api typecheck
```

Expected: typecheck passes.

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/client.ts packages/db/src/client.mysql.ts packages/db/src/client.sqlite.ts
git commit -m "fix(db): make db client dialect-aware for sqlite local dev"
```

---

## Task 2: Add OpenAI Package

**Files:**
- Modify: `apps/api/package.json`
- Run: `bun install`

- [ ] **Step 1: Add dependency**

Modify `apps/api/package.json` dependencies:

```json
"dependencies": {
  "@elysiajs/cors": "^1.0.4",
  "@waterfall/db": "workspace:*",
  "better-auth": "^1.6.23",
  "drizzle-orm": "^0.31.2",
  "elysia": "^1.0.27",
  "openai": "^4.52.0"
}
```

- [ ] **Step 2: Install**

Run:
```bash
bun install
```

Expected: lockfile updated, `node_modules/openai` present.

- [ ] **Step 3: Commit**

```bash
git add apps/api/package.json bun.lock
git commit -m "chore(api): add openai dependency"
```

---

## Task 3: Build Domain Error Classes

**Files:**
- Create: `apps/api/src/lib/errors.ts`

- [ ] **Step 1: Create error classes**

```ts
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super("UNAUTHORIZED", message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super("FORBIDDEN", message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super("NOT_FOUND", `${resource} not found`, 404);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: unknown) {
    super("VALIDATION_ERROR", message, 422, details);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests") {
    super("RATE_LIMITED", message, 429);
  }
}

export class InternalError extends AppError {
  constructor(message = "Internal server error") {
    super("INTERNAL_ERROR", message, 500);
  }
}

export class LlmError extends AppError {
  constructor(message = "LLM request failed", statusCode = 502, details?: unknown) {
    super("LLM_ERROR", message, statusCode, details);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/lib/errors.ts
git commit -m "feat(api): add domain error classes"
```

---

## Task 4: Build Centralized Error Handler Middleware

**Files:**
- Create: `apps/api/src/middleware/error.ts`
- Modify: `apps/api/src/index.ts`

- [ ] **Step 1: Write error handler plugin**

```ts
import { Elysia } from "elysia";
import { AppError } from "../lib/errors";

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function formatError(error: AppError): ErrorResponse {
  return {
    error: {
      code: error.code,
      message: error.message,
      details: error.details,
    },
  };
}

export const errorHandler = new Elysia({ name: "error-handler" }).onError(
  ({ code, error, set }) => {
    if (error instanceof AppError) {
      set.status = error.statusCode;
      return formatError(error);
    }

    // Elysia validation errors
    if (code === "VALIDATION") {
      set.status = 422;
      return {
        error: {
          code: "VALIDATION_ERROR",
          message: error.message,
          details: error.all,
        },
      };
    }

    // Not found
    if (code === "NOT_FOUND") {
      set.status = 404;
      return {
        error: {
          code: "NOT_FOUND",
          message: "Route not found",
        },
      };
    }

    // Unknown errors
    console.error("Unhandled error:", error);
    set.status = 500;
    return {
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error",
      },
    };
  },
);
```

- [ ] **Step 2: Register error handler in API**

Modify `apps/api/src/index.ts` to use `errorHandler` as the first plugin:

```ts
import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { auth } from "./lib/auth";
import { errorHandler } from "./middleware/error";
import { securityHeaders, authRateLimit } from "./middleware/security";
import { healthRoutes } from "./routes/health";
import { projectRoutes } from "./routes/projects";

const app = new Elysia()
  .use(errorHandler)
  .use(securityHeaders)
  .use(
    cors({
      origin: process.env.PUBLIC_APP_URL ?? "http://localhost:3000",
      credentials: true,
      allowedHeaders: ["content-type", "authorization"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  )
  .use(authRateLimit)
  .all("/api/auth/*", async ({ request }) => auth.handler(request))
  .use(healthRoutes)
  .use(projectRoutes)
  .listen(process.env.PORT ?? 4000);
```

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/middleware/error.ts apps/api/src/index.ts
git commit -m "feat(api): add centralized error handler"
```

---

## Task 5: Refactor Auth Middleware to Throw Domain Errors

**Files:**
- Modify: `apps/api/src/middleware/auth.ts`

- [ ] **Step 1: Throw UnauthorizedError**

```ts
import { Elysia } from "elysia";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { UnauthorizedError } from "../lib/errors";
import { db } from "../lib/db";
import { users } from "@waterfall/db/schema";

export interface AuthUser {
  id: number;
  email: string;
  name: string | null;
  role: "user" | "admin";
  status: "active" | "suspended";
}

export const authMiddleware = new Elysia({ name: "auth-middleware" }).derive(
  { as: "scoped" },
  async ({ request }): Promise<{ user: AuthUser | null }> => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return { user: null };

    const userId = Number(session.user.id);
    if (!Number.isFinite(userId)) return { user: null };

    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
      },
    });

    if (!user || user.status !== "active") return { user: null };

    return { user: user as AuthUser };
  },
);

export function requireUser(user: AuthUser | null): asserts user is AuthUser {
  if (!user) throw new UnauthorizedError();
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/middleware/auth.ts
git commit -m "refactor(api): auth middleware throws UnauthorizedError"
```

---

## Task 6: Refactor Project Routes to Use Domain Errors

**Files:**
- Modify: `apps/api/src/routes/projects.ts`

- [ ] **Step 1: Use requireUser and remove manual 401**

```ts
import { Elysia, t } from "elysia";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../lib/db";
import { projects } from "@waterfall/db/schema";
import { authMiddleware, requireUser } from "../middleware/auth";

export const projectRoutes = new Elysia({ prefix: "/api/projects" })
  .use(authMiddleware)
  .get("/", async ({ user }) => {
    requireUser(user);
    return db.query.projects.findMany({
      where: eq(projects.userId, user.id),
      orderBy: desc(projects.createdAt),
    });
  })
  .post(
    "/",
    async ({ user, body, set }) => {
      requireUser(user);
      await db.insert(projects).values({
        userId: user.id,
        name: body.name,
        description: body.description ?? null,
      });
      const project = await db.query.projects.findFirst({
        where: and(eq(projects.userId, user.id), eq(projects.name, body.name)),
        orderBy: desc(projects.createdAt),
      });
      set.status = 201;
      return project ?? { id: 0, name: body.name };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 160 }),
        description: t.Optional(t.String({ maxLength: 2000 })),
      }),
    },
  );
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/routes/projects.ts
git commit -m "refactor(api): project routes use centralized errors"
```

---

## Task 7: Build LLM Service with CMS Config

**Files:**
- Create: `apps/api/src/lib/llm.ts`
- Reference: `packages/db/src/schema.ts` (`appSettings` table)

- [ ] **Step 1: Create LLM service**

```ts
import OpenAI from "openai";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { appSettings } from "@waterfall/db/schema";
import { LlmError } from "./errors";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmResult {
  text: string;
  model: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  finishReason: string | null;
}

interface LlmConfig {
  provider: string;
  baseUrl?: string;
  model: string;
  apiKey: string;
  maxRetries?: number;
}

const DEFAULT_CONFIG: LlmConfig = {
  provider: "openai",
  model: "gpt-4o-mini",
  apiKey: process.env.OPENAI_API_KEY ?? "",
  maxRetries: 2,
};

export async function getLlmConfig(): Promise<LlmConfig> {
  const row = await db.query.appSettings.findFirst({
    where: eq(appSettings.settingKey, "llm.config"),
  });

  const stored: Partial<LlmConfig> = row?.valueJson
    ? (row.valueJson as Partial<LlmConfig>)
    : {};

  return {
    ...DEFAULT_CONFIG,
    ...stored,
  };
}

export async function generateText(
  messages: LlmMessage[],
  options?: Partial<{ model: string; temperature: number; maxTokens: number }>,
): Promise<LlmResult> {
  const config = await getLlmConfig();

  if (!config.apiKey) {
    throw new LlmError("LLM API key is not configured", 503);
  }

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl,
    maxRetries: config.maxRetries ?? 2,
  });

  try {
    const response = await client.chat.completions.create({
      model: options?.model ?? config.model,
      messages,
      temperature: options?.temperature,
      max_tokens: options?.maxTokens,
    });

    const choice = response.choices[0];
    if (!choice) {
      throw new LlmError("LLM returned no choices");
    }

    return {
      text: choice.message.content ?? "",
      model: response.model,
      finishReason: choice.finish_reason,
      usage: response.usage
        ? {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
            totalTokens: response.usage.total_tokens,
          }
        : undefined,
    };
  } catch (err) {
    if (err instanceof LlmError) throw err;

    const openaiError = err as { status?: number; message?: string };
    throw new LlmError(
      openaiError.message ?? "LLM request failed",
      openaiError.status ?? 502,
      err,
    );
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/lib/llm.ts
git commit -m "feat(api): add OpenAI-compatible LLM service with CMS config"
```

---

## Task 8: Add LLM Health/Test Route

**Files:**
- Create: `apps/api/src/routes/llm.ts`
- Modify: `apps/api/src/index.ts`

- [ ] **Step 1: Create a minimal LLM route for smoke-testing**

```ts
import { Elysia, t } from "elysia";
import { generateText } from "../lib/llm";
import { authMiddleware, requireUser } from "../middleware/auth";

export const llmRoutes = new Elysia({ prefix: "/api/llm" })
  .use(authMiddleware)
  .post(
    "/generate",
    async ({ user, body }) => {
      requireUser(user);
      const result = await generateText(body.messages);
      return result;
    },
    {
      body: t.Object({
        messages: t.Array(
          t.Object({
            role: t.Union([t.Literal("system"), t.Literal("user"), t.Literal("assistant")]),
            content: t.String(),
          }),
        ),
      }),
    },
  );
```

- [ ] **Step 2: Register route**

In `apps/api/src/index.ts`, add:

```ts
import { llmRoutes } from "./routes/llm";
```

and `.use(llmRoutes)` after project routes.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/routes/llm.ts apps/api/src/index.ts
git commit -m "feat(api): add llm smoke-test route"
```

---

## Task 9: Add Error Handler Tests

**Files:**
- Create: `apps/api/src/middleware/error.test.ts`

- [ ] **Step 1: Write tests**

```ts
import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import { errorHandler } from "./error";
import { UnauthorizedError, ValidationError } from "../lib/errors";

describe("errorHandler", () => {
  it("returns 401 for UnauthorizedError", async () => {
    const app = new Elysia()
      .use(errorHandler)
      .get("/", () => {
        throw new UnauthorizedError();
      });

    const res = await app.handle(new Request("http://localhost/"));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 422 for ValidationError", async () => {
    const app = new Elysia()
      .use(errorHandler)
      .get("/", () => {
        throw new ValidationError("name is required");
      });

    const res = await app.handle(new Request("http://localhost/"));
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.message).toBe("name is required");
  });

  it("returns 422 for Elysia validation errors", async () => {
    const app = new Elysia()
      .use(errorHandler)
      .post("/", ({ body }) => body, {
        body: "t" as never, // force validation
      });

    const res = await app.handle(
      new Request("http://localhost/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(res.status).toBe(422);
  });

  it("returns 500 for unexpected errors", async () => {
    const app = new Elysia()
      .use(errorHandler)
      .get("/", () => {
        throw new Error("boom");
      });

    const res = await app.handle(new Request("http://localhost/"));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
  });
});
```

- [ ] **Step 2: Run tests**

```bash
bun run --cwd apps/api test
```

Expected: all tests pass.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/middleware/error.test.ts
git commit -m "test(api): add error handler tests"
```

---

## Task 10: Add LLM Service Tests

**Files:**
- Create: `apps/api/src/lib/llm.test.ts`

- [ ] **Step 1: Write tests**

```ts
import { describe, expect, it } from "bun:test";
import { generateText, getLlmConfig } from "./llm";

describe("getLlmConfig", () => {
  it("falls back to defaults when no setting exists", async () => {
    const config = await getLlmConfig();
    expect(config.provider).toBe("openai");
    expect(config.model).toBe("gpt-4o-mini");
  });
});

describe("generateText", () => {
  it("throws when api key is missing", async () => {
    process.env.OPENAI_API_KEY = "";
    await expect(
      generateText([{ role: "user", content: "hello" }]),
    ).rejects.toThrow("LLM API key is not configured");
  });
});
```

- [ ] **Step 2: Run tests**

```bash
bun run --cwd apps/api test
```

Expected: tests pass (the missing-key test should pass).

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/lib/llm.test.ts
git commit -m "test(api): add llm service tests"
```

---

## Task 11: Update Existing Tests for New Error Shape

**Files:**
- Modify: `apps/api/src/routes/projects.test.ts`
- Modify: `apps/api/src/middleware/security.test.ts` (if needed)

- [ ] **Step 1: Update projects test**

```ts
import { describe, expect, it } from "bun:test";
import { app } from "../index";

describe("project routes", () => {
  it("returns 401 when not authenticated", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/projects", { method: "GET" }),
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects invalid project payload", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "" }),
      }),
    );
    expect(res.status).toBe(422);
  });
});
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/routes/projects.test.ts
git commit -m "test(api): update project route tests for centralized error shape"
```

---

## Task 12: Final Verification

- [ ] **Step 1: Typecheck all packages**

```bash
bun run typecheck
```

Expected: no errors.

- [ ] **Step 2: Run API tests**

```bash
bun run test
```

Expected: all pass.

- [ ] **Step 3: Smoke-test SQLite dev**

```bash
bun run db:use:sqlite
DB_DIALECT=sqlite bun run --cwd apps/api dev
```

Expected: API starts without MySQL.

- [ ] **Step 4: Review git log**

```bash
git log --oneline -12
```

Expected: clean atomic commits.

---

## Spec Coverage Check

| Spec Requirement | Task |
|---|---|
| OpenAI-compatible LLM engine | Task 2, 7, 8 |
| Runtime CMS config via `app_settings` | Task 7 |
| Centralized dynamic error handling | Task 3, 4, 5, 6 |
| SQLite local dev works | Task 1 |
| Tests | Task 9, 10, 11 |

No placeholders or gaps identified.
