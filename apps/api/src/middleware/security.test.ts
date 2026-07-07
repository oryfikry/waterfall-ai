import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import { authRateLimit, isRateLimited } from "./security";

describe("isRateLimited", () => {
  it("allows requests under the limit and blocks beyond it", () => {
    const key = "test-key";
    for (let i = 0; i < 10; i += 1) {
      expect(isRateLimited(key)).toBe(false);
    }
    expect(isRateLimited(key)).toBe(true);
  });
});

describe("authRateLimit", () => {
  const app = new Elysia()
    .use(authRateLimit)
    .post("/api/auth/login", () => ({ ok: true }));

  it("blocks repeated auth requests from the same IP", async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await app.handle(
        new Request("http://localhost/api/auth/login", { method: "POST" }),
      );
      expect(res.status).toBe(200);
    }
    const blocked = await app.handle(
      new Request("http://localhost/api/auth/login", { method: "POST" }),
    );
    expect(blocked.status).toBe(429);
    const body = await blocked.json();
    expect(body.error).toBe("too_many_requests");
  });

  it("does not rate-limit non-auth routes", async () => {
    const otherApp = new Elysia()
      .use(authRateLimit)
      .post("/api/projects", () => ({ ok: true }));
    for (let i = 0; i < 15; i += 1) {
      const res = await otherApp.handle(
        new Request("http://localhost/api/projects", { method: "POST" }),
      );
      expect(res.status).toBe(200);
    }
  });
});
