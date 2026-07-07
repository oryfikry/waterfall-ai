import { describe, expect, it } from "bun:test";
import { generateText, getLlmConfig } from "./llm";

describe("getLlmConfig", () => {
  it("falls back to defaults when no setting exists", async () => {
    const config = await getLlmConfig();
    expect(config.provider).toBe("openai");
    expect(config.model).toBe("gpt-4o-mini");
  });
});

describe("generateText", () => {
  it("throws when api key is missing", async () => {
    const original = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "";
    await expect(
      generateText([{ role: "user", content: "hello" }]),
    ).rejects.toThrow("LLM API key is not configured");
    process.env.OPENAI_API_KEY = original;
  });
});
