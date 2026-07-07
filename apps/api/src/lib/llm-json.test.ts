import { describe, expect, it } from "bun:test";
import { extractJson } from "./llm-json";

describe("extractJson", () => {
  it("extracts a JSON object from surrounding text", () => {
    const text = 'Some preamble\n\n{"foo": "bar"}\n\nSome postamble';
    expect(extractJson<{ foo: string }>(text)).toEqual({ foo: "bar" });
  });

  it("extracts a JSON array from surrounding text", () => {
    const text = 'Here is the list: [1, 2, 3] end';
    expect(extractJson<number[]>(text)).toEqual([1, 2, 3]);
  });

  it("throws when no JSON is found", () => {
    expect(() => extractJson("no json here")).toThrow();
  });

  it("throws when JSON is invalid", () => {
    expect(() => extractJson('{"foo":')).toThrow();
  });
});
