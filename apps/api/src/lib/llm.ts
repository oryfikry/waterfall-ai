import OpenAI from "openai";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { appSettings } from "@waterfall/db/schema";
import { LlmError } from "./errors";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmResult {
  text: string;
  model: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  finishReason: string | null;
}

interface LlmConfig {
  provider: string;
  baseUrl?: string;
  model: string;
  apiKey: string;
  maxRetries?: number;
}

const DEFAULT_CONFIG: LlmConfig = {
  provider: "openai",
  model: "gpt-4o-mini",
  apiKey: process.env.OPENAI_API_KEY ?? "",
  maxRetries: 2,
};

export async function getLlmConfig(): Promise<LlmConfig> {
  let stored: Partial<LlmConfig> = {};
  try {
    const row = await db.query.appSettings.findFirst({
      where: eq(appSettings.settingKey, "llm.config"),
    });
    stored = row?.valueJson ? (row.valueJson as Partial<LlmConfig>) : {};
  } catch (err) {
    // If the database is unavailable (e.g. tests, wrong dialect selected),
    // fall back to environment defaults so the service stays usable.
    console.warn("[llm] failed to read config from database, using defaults", err);
  }

  return {
    ...DEFAULT_CONFIG,
    ...stored,
  };
}

export async function generateText(
  messages: LlmMessage[],
  options?: Partial<{ model: string; temperature: number; maxTokens: number }>,
): Promise<LlmResult> {
  const config = await getLlmConfig();

  if (!config.apiKey) {
    throw new LlmError("LLM API key is not configured", 503);
  }

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl,
    maxRetries: config.maxRetries ?? 2,
  });

  try {
    const response = await client.chat.completions.create({
      model: options?.model ?? config.model,
      messages,
      temperature: options?.temperature,
      max_tokens: options?.maxTokens,
    });

    const choice = response.choices[0];
    if (!choice) {
      throw new LlmError("LLM returned no choices");
    }

    return {
      text: choice.message.content ?? "",
      model: response.model,
      finishReason: choice.finish_reason,
      usage: response.usage
        ? {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
            totalTokens: response.usage.total_tokens,
          }
        : undefined,
    };
  } catch (err) {
    if (err instanceof LlmError) throw err;

    const openaiError = err as { status?: number; message?: string };
    throw new LlmError(
      openaiError.message ?? "LLM request failed",
      openaiError.status ?? 502,
      err,
    );
  }
}
