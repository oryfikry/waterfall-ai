import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { auth } from "./lib/auth";
import { AppError } from "./lib/errors";
import { QuotaExceededError } from "./middleware/quota";
import { securityHeaders, authRateLimit } from "./middleware/security";
import { healthRoutes } from "./routes/health";
import { llmRoutes } from "./routes/llm";
import { prdRoutes } from "./routes/prds";
import { projectRoutes } from "./routes/projects";

const app = new Elysia()
  .onError(({ code, error, set }) => {
    if (error instanceof AppError) {
      set.status = error.statusCode;
      return {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      };
    }

    if (error instanceof QuotaExceededError) {
      set.status = 429;
      set.headers["Retry-After"] = Math.max(
        1,
        Math.ceil((error.retryAt.getTime() - Date.now()) / 1000),
      ).toString();
      return {
        error: "quota_exceeded",
        message: `You've used ${error.used}/${error.limit} PRD generations this week.`,
        used: error.used,
        limit: error.limit,
        resets_at: error.retryAt.toISOString(),
        upgrade_url: "/settings/billing",
      };
    }

    if (code === "VALIDATION") {
      set.status = 422;
      return {
        error: {
          code: "VALIDATION_ERROR",
          message: error.message,
          details: "all" in error ? error.all : undefined,
        },
      };
    }

    if (code === "NOT_FOUND") {
      set.status = 404;
      return {
        error: {
          code: "NOT_FOUND",
          message: "Route not found",
        },
      };
    }

    console.error("Unhandled error:", error);
    set.status = 500;
    return {
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error",
      },
    };
  })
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
  .use(prdRoutes)
  .use(llmRoutes)
  .listen(process.env.PORT ?? 4000);

export { app };

console.log(
  `🌊 Waterfall API running at http://${app.server?.hostname}:${app.server?.port}`,
);
