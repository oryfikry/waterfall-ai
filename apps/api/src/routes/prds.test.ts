import { describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { app } from "../index";
import { db } from "../lib/db";
import { prdGenerationEvents, projects, users } from "@waterfall/db/schema";

async function createTestUser(): Promise<{
  cookie: string;
  userId: number;
}> {
  const email = `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const password = "password123!";

  const res = await app.handle(
    new Request("http://localhost/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name: "Test User" }),
    }),
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to create test user: ${res.status} ${body}`);
  }

  const cookie = res.headers.get("set-cookie") ?? "";
  const body = (await res.json()) as { user: { id: string } };
  return { cookie, userId: Number(body.user.id) };
}

async function createTestProject(
  cookie: string,
): Promise<number> {
  const res = await app.handle(
    new Request("http://localhost/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        name: "Test Project",
        description: "A project for testing",
      }),
    }),
  );

  expect(res.status).toBe(201);
  const body = (await res.json()) as { id: number };
  return body.id;
}

describe("prd routes", () => {
  it("returns 401 when not authenticated", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: 1,
          description: "a".repeat(50),
        }),
      }),
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 422 for an invalid payload", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: 1, description: "too short" }),
      }),
    );
    expect(res.status).toBe(422);
  });

  it("returns 404 when the project does not belong to the user", async () => {
    const { cookie } = await createTestUser();

    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          projectId: 99999,
          description: "a".repeat(50),
        }),
      }),
    );

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error.code).toBe("NOT_FOUND");
  });

  it("returns 429 when the free-tier PRD quota is exhausted", async () => {
    const { cookie, userId } = await createTestUser();
    const projectId = await createTestProject(cookie);

    await db.insert(prdGenerationEvents).values([
      { userId },
      { userId },
      { userId },
    ]);

    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          projectId,
          description: "a".repeat(50),
        }),
      }),
    );

    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe("quota_exceeded");
  });
});
