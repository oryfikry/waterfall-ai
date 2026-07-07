import { Elysia, t } from "elysia";
import { and, eq } from "drizzle-orm";
import { db } from "../lib/db";
import { NotFoundError, ValidationError } from "../lib/errors";
import { authMiddleware, requireUser } from "../middleware/auth";
import {
  consumePrdQuota,
  quotaGuard,
  refundPrdQuota,
} from "../middleware/quota";
import {
  analyzeAmbiguity,
  approvePrd,
  createPrd,
  generatePrdSections,
  getPrdWithSections,
  saveClarifyingQuestions,
  saveSections,
  snapshotVersion,
  updateSection,
} from "../lib/prd";
import {
  prdClarifications,
  prdGenerationEvents,
  projects,
  prds,
} from "@waterfall/db/schema";

async function requireProjectOwner(
  userId: number,
  projectId: number,
): Promise<void> {
  const project = await db.query.projects.findFirst({
    where: and(eq(projects.id, projectId), eq(projects.userId, userId)),
  });
  if (!project) throw new NotFoundError("Project");
}

async function requirePrdOwner(userId: number, prdId: number): Promise<void> {
  const prd = await db.query.prds.findFirst({
    where: eq(prds.id, prdId),
  });
  if (!prd) throw new NotFoundError("PRD");
  await requireProjectOwner(userId, prd.projectId);
}

export const prdRoutes = new Elysia({ prefix: "/api/prds" })
  .use(authMiddleware)
  .use(quotaGuard)
  .post(
    "/generate",
    async ({ user, body, set }) => {
      requireUser(user);
      await requireProjectOwner(user.id, body.projectId);

      const { eventId } = await consumePrdQuota(user.id);

      try {
        const ambiguity = await analyzeAmbiguity(body.description);
        const { prdId } = await createPrd(
          body.projectId,
          "Generated PRD",
          body.description,
        );
        await db
          .update(prdGenerationEvents)
          .set({ prdId })
          .where(eq(prdGenerationEvents.id, eventId));

        if (!ambiguity.isComplete) {
          await saveClarifyingQuestions(prdId, ambiguity.questions);
          const saved = await db.query.prdClarifications.findMany({
            where: eq(prdClarifications.prdId, prdId),
            orderBy: prdClarifications.sortOrder,
          });
          set.status = 201;
          return {
            id: prdId,
            status: "draft",
            clarifications: saved.map((c) => ({ id: c.id, question: c.question })),
          };
        }

        const generated = await generatePrdSections(body.description, []);
        await saveSections(prdId, generated.sections);
        set.status = 201;
        return {
          id: prdId,
          status: "draft",
          title: generated.title,
          sections: generated.sections,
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
  )
  .post(
    "/:id/clarify",
    async ({ user, params, body, set }) => {
      requireUser(user);
      const prdId = Number(params.id);
      await requirePrdOwner(user.id, prdId);

      const clarifications = await db.query.prdClarifications.findMany({
        where: eq(prdClarifications.prdId, prdId),
      });

      const answered = clarifications.map((c) => {
        const answer = body.answers.find((a) => a.questionId === c.id);
        return { question: c.question, answer: answer?.answer ?? null };
      });

      if (answered.some((a) => !a.answer)) {
        throw new ValidationError("All clarifying questions must be answered");
      }

      const prd = await db.query.prds.findFirst({
        where: eq(prds.id, prdId),
      });
      if (!prd) throw new NotFoundError("PRD");

      const generated = await generatePrdSections(prd.sourceInput, answered);
      await saveSections(prdId, generated.sections);

      set.status = 200;
      return {
        id: prdId,
        status: "draft",
        title: generated.title,
        sections: generated.sections,
      };
    },
    {
      params: t.Object({ id: t.Numeric() }),
      body: t.Object({
        answers: t.Array(
          t.Object({
            questionId: t.Numeric(),
            answer: t.String({ minLength: 1 }),
          }),
        ),
      }),
    },
  )
  .patch(
    "/:id/sections/:sectionId",
    async ({ user, params, body, set }) => {
      requireUser(user);
      const prdId = Number(params.id);
      await requirePrdOwner(user.id, prdId);

      const sectionId = Number(params.sectionId);
      await updateSection(sectionId, body.title, body.contentMd);
      const version = await snapshotVersion(prdId);

      set.status = 200;
      return { version };
    },
    {
      params: t.Object({ id: t.Numeric(), sectionId: t.Numeric() }),
      body: t.Object({
        title: t.String({ minLength: 1, maxLength: 200 }),
        contentMd: t.String({ minLength: 1, maxLength: 50000 }),
      }),
    },
  )
  .post(
    "/:id/approve",
    async ({ user, params, set }) => {
      requireUser(user);
      const prdId = Number(params.id);
      await requirePrdOwner(user.id, prdId);

      await approvePrd(prdId);
      set.status = 200;
      return { status: "approved" };
    },
    {
      params: t.Object({ id: t.Numeric() }),
    },
  )
  .get(
    "/:id",
    async ({ user, params }) => {
      requireUser(user);
      const prdId = Number(params.id);
      await requirePrdOwner(user.id, prdId);

      const prd = await getPrdWithSections(prdId);
      if (!prd) throw new NotFoundError("PRD");
      return prd;
    },
    {
      params: t.Object({ id: t.Numeric() }),
    },
  );
