import { LlmError } from "./errors";

export function extractJson<T>(text: string): T {
  const match = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (!match) {
    throw new LlmError("LLM response did not contain valid JSON");
  }

  try {
    return JSON.parse(match[0]) as T;
  } catch (err) {
    throw new LlmError("LLM response contained invalid JSON", 502, err);
  }
}
