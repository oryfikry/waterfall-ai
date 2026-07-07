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
