import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { auth } from "./lib/auth";
import { securityHeaders, authRateLimit } from "./middleware/security";
import { healthRoutes } from "./routes/health";
import { projectRoutes } from "./routes/projects";

const app = new Elysia()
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

export { app };

console.log(
  `🌊 Waterfall API running at http://${app.server?.hostname}:${app.server?.port}`,
);
