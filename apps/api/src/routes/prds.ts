import { Elysia, t } from "elysia";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../lib/db";
import { generateText } from "../lib/llm";
import { InternalError, NotFoundError } from "../lib/errors";
import { authMiddleware, requireUser } from "../middleware/auth";
import {
  consumePrdQuota,
  quotaGuard,
  refundPrdQuota,
} from "../middleware/quota";
import { prdVersions, prds, projects } from "@waterfall/db/schema";

export const prdRoutes = new Elysia({ prefix: "/api/prds" })
  .use(authMiddleware)
  .use(quotaGuard)
  .post(
    "/generate",
    async ({ user, body, set }) => {
      requireUser(user);

      const project = await db.query.projects.findFirst({
        where: and(
          eq(projects.id, body.projectId),
          eq(projects.userId, user.id),
        ),
      });
      if (!project) throw new NotFoundError("Project");

      const { eventId } = await consumePrdQuota(user.id);

      try {
        const result = await generateText([
          {
            role: "system",
            content:
              "You are an expert product manager. Write a concise, structured Product Requirements Document (PRD) in Markdown. Include: overview, goals, functional requirements with acceptance criteria, and testing requirements. Do not invent requirements not stated by the user.",
          },
          { role: "user", content: body.description },
        ]);

        const prd = await db.transaction(async (tx) => {
          await tx.insert(prds).values({
            projectId: body.projectId,
            title: `${project.name} PRD`,
            sourceInput: body.description,
            status: "draft",
          });

          const inserted = await tx.query.prds.findFirst({
            where: eq(prds.projectId, body.projectId),
            orderBy: desc(prds.createdAt),
          });
          if (!inserted) throw new InternalError();

          await tx.insert(prdVersions).values({
            prdId: inserted.id,
            version: 1,
            contentMd: result.text,
          });

          return inserted;
        });

        set.status = 201;
        return {
          id: prd.id,
          projectId: prd.projectId,
          title: prd.title,
          status: prd.status,
          content: result.text,
        };
      } catch (err) {
        await refundPrdQuota(eventId, user.id);
        throw err;
      }
    },
    {
      body: t.Object({
        projectId: t.Number({ minimum: 1 }),
        description: t.String({ minLength: 30, maxLength: 10000 }),
      }),
    },
  );
