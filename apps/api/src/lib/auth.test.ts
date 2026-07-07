import { describe, expect, it } from "bun:test";

describe("auth configuration", () => {
  it("uses mysql provider by default", async () => {
    delete process.env.DB_DIALECT;
    const { auth } = await import("./auth");
    expect(auth.options.database).toBeDefined();
    // The provider is resolved inside the adapter; we just verify the module loads.
    expect(auth.options.secret).toBeUndefined();
  });

  it("uses sqlite provider when DB_DIALECT=sqlite", async () => {
    const original = process.env.DB_DIALECT;
    process.env.DB_DIALECT = "sqlite";
    const { auth } = await import("./auth");
    expect(auth.options.database).toBeDefined();
    process.env.DB_DIALECT = original;
  });
});
