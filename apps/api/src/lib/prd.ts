import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { generateText } from "../lib/llm";
import { extractJson } from "../lib/llm-json";
import { getInsertId } from "../lib/insert-id";
import {
  ambiguityAnalysisPrompt,
  prdGenerationPrompt,
  type AmbiguityResult,
  type ClarificationQuestion,
  type PrdGenerationResult,
  type PrdSection,
} from "../lib/prd-prompts";
import {
  prdClarifications,
  prdSections,
  prdVersions,
  prds,
} from "@waterfall/db/schema";

export async function analyzeAmbiguity(
  description: string,
): Promise<AmbiguityResult> {
  const result = await generateText(ambiguityAnalysisPrompt(description));
  return extractJson<AmbiguityResult>(result.text);
}

export async function generatePrdSections(
  description: string,
  clarifications: Array<{ question: string; answer: string | null }>,
): Promise<PrdGenerationResult> {
  const result = await generateText(
    prdGenerationPrompt(description, clarifications),
  );
  return extractJson<PrdGenerationResult>(result.text);
}

export async function createPrd(
  projectId: number,
  title: string,
  description: string,
): Promise<{ prdId: number }> {
  const insertResult = await db.insert(prds).values({
    projectId,
    title,
    sourceInput: description,
    status: "draft",
  });
  return { prdId: getInsertId(insertResult) };
}

export async function saveClarifyingQuestions(
  prdId: number,
  questions: ClarificationQuestion[],
): Promise<void> {
  if (questions.length === 0) return;
  await db.insert(prdClarifications).values(
    questions.map((q, index) => ({
      prdId,
      question: q.question,
      sortOrder: index,
    })),
  );
}

export async function saveSections(
  prdId: number,
  sections: PrdSection[],
): Promise<void> {
  if (sections.length === 0) return;
  await db.insert(prdSections).values(
    sections.map((s, index) => ({
      prdId,
      title: s.title,
      contentMd: s.contentMd,
      sortOrder: index,
    })),
  );
}

export async function updateSection(
  sectionId: number,
  title: string,
  contentMd: string,
): Promise<void> {
  await db
    .update(prdSections)
    .set({ title, contentMd })
    .where(eq(prdSections.id, sectionId));
}

export async function snapshotVersion(prdId: number): Promise<number> {
  const prd = await db.query.prds.findFirst({
    where: eq(prds.id, prdId),
  });
  if (!prd) throw new Error("PRD not found");

  const sections = await db.query.prdSections.findMany({
    where: eq(prdSections.prdId, prdId),
    orderBy: prdSections.sortOrder,
  });

  const contentMd = sections
    .map((s) => `# ${s.title}\n\n${s.contentMd}`)
    .join("\n\n");

  const nextVersion = prd.currentVersion + 1;
  await db.insert(prdVersions).values({
    prdId,
    version: nextVersion,
    contentMd,
  });
  await db
    .update(prds)
    .set({ currentVersion: nextVersion })
    .where(eq(prds.id, prdId));

  return nextVersion;
}

export async function approvePrd(prdId: number): Promise<void> {
  await snapshotVersion(prdId);
  await db
    .update(prds)
    .set({ status: "approved", approvedAt: new Date() })
    .where(eq(prds.id, prdId));
}

export async function getPrdWithSections(prdId: number) {
  return db.query.prds.findFirst({
    where: eq(prds.id, prdId),
    with: {
      sections: {
        orderBy: prdSections.sortOrder,
      },
      clarifications: {
        orderBy: prdClarifications.sortOrder,
      },
    },
  });
}
