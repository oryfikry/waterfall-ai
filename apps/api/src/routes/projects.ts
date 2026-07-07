import { Elysia, t } from "elysia";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../lib/db";
import { projects } from "@waterfall/db/schema";
import { authMiddleware } from "../middleware/auth";

export const projectRoutes = new Elysia({ prefix: "/api/projects" })
  .use(authMiddleware)
  .get("/", async ({ user, set }) => {
    if (!user) {
      set.status = 401;
      return { error: "unauthorized" };
    }
    return db.query.projects.findMany({
      where: eq(projects.userId, user.id),
      orderBy: desc(projects.createdAt),
    });
  })
  .post(
    "/",
    async ({ user, body, set }) => {
      if (!user) {
        set.status = 401;
        return { error: "unauthorized" };
      }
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
