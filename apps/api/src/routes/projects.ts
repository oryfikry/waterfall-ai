import { Elysia, t } from "elysia";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../lib/db";
import { NotFoundError } from "../lib/errors";
import { projects, prds } from "@waterfall/db/schema";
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
  )
  .get(
    "/:id",
    async ({ user, params }) => {
      requireUser(user);
      const projectId = Number(params.id);
      const project = await db.query.projects.findFirst({
        where: and(eq(projects.id, projectId), eq(projects.userId, user.id)),
      });
      if (!project) throw new NotFoundError("Project");
      return project;
    },
    {
      params: t.Object({ id: t.Numeric() }),
    },
  )
  .get(
    "/:id/prds",
    async ({ user, params }) => {
      requireUser(user);
      const projectId = Number(params.id);
      const project = await db.query.projects.findFirst({
        where: and(eq(projects.id, projectId), eq(projects.userId, user.id)),
      });
      if (!project) throw new NotFoundError("Project");

      return db.query.prds.findMany({
        where: eq(prds.projectId, projectId),
        orderBy: desc(prds.createdAt),
      });
    },
    {
      params: t.Object({ id: t.Numeric() }),
    },
  );
