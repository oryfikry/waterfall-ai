import { Elysia } from "elysia";

export const healthRoutes = new Elysia({ prefix: "/health" }).get("/", () => ({
  status: "ok",
  service: "waterfall-api",
  timestamp: new Date().toISOString(),
}));
