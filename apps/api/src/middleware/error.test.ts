import { describe, expect, it } from "bun:test";
import { app } from "../index";

describe("error handling", () => {
  it("returns consistent 401 for unauthenticated requests", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/projects"),
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
    expect(body.error.message).toBeDefined();
  });

  it("returns consistent 422 for validation errors", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "" }),
      }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns consistent 404 for unknown routes", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/not-a-route"),
    );
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error.code).toBe("NOT_FOUND");
  });
});
