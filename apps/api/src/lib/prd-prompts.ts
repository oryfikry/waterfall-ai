import type { LlmMessage } from "./llm";

export interface ClarificationQuestion {
  id: string;
  question: string;
}

export interface AmbiguityResult {
  isComplete: boolean;
  questions: ClarificationQuestion[];
}

export interface PrdSection {
  title: string;
  contentMd: string;
}

export interface PrdGenerationResult {
  title: string;
  sections: PrdSection[];
}

export function ambiguityAnalysisPrompt(description: string): LlmMessage[] {
  return [
    {
      role: "system",
      content:
        "You analyze product descriptions for ambiguity. Return ONLY a JSON object with no markdown, no prose, and no code fences. " +
        "Decide whether the description contains enough information to write a complete PRD. " +
        "If anything required is missing or unclear, set isComplete to false and provide 1-5 targeted clarifying questions. " +
        "Required areas: target users, tech stack, auth model, data model, success criteria, key user flows, integrations, monetization. " +
        "Do not invent requirements. Output shape: { isComplete: boolean, questions: [{ id: string, question: string }] }.",
    },
    { role: "user", content: description },
  ];
}

export function prdGenerationPrompt(
  description: string,
  clarifications: Array<{ question: string; answer: string | null }>,
): LlmMessage[] {
  const answered = clarifications
    .filter((c) => c.answer)
    .map((c) => `Q: ${c.question}\nA: ${c.answer}`)
    .join("\n\n");

  return [
    {
      role: "system",
      content:
        "You are an expert product manager. Write a complete, structured PRD. " +
        "Return ONLY a JSON object with no markdown, no prose, and no code fences. " +
        "Output shape: { title: string, sections: [{ title: string, contentMd: string }] }. " +
        "Include these sections in order: Overview, Goals, Functional Requirements, Non-Functional Requirements, Data Model, User Flows, Testing Requirements. " +
        "Rules: (1) never invent requirements not stated by the user or clarifications; " +
        "(2) every requirement must trace to user input or an answered clarification; " +
        "(3) each functional requirement must include acceptance criteria; " +
        "(4) each feature must include required unit tests and E2E tests where user-facing; " +
        "(5) no vague language like 'robust' or 'seamless' without measurable criteria.",
    },
    {
      role: "user",
      content:
        `Product description:\n${description}` +
        (answered ? `\n\nClarifications:\n${answered}` : ""),
    },
  ];
}
