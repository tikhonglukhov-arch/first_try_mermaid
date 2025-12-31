import { describe, expect, it } from "vitest";
import { extractMermaidBlock } from "./parseMermaid";

describe("extractMermaidBlock", () => {
  it("extracts a mermaid fenced block and returns remaining text", () => {
    const input = [
      "Here is the diagram:",
      "```mermaid",
      "flowchart TD",
      "  A --> B",
      "```",
      "And some notes."
    ].join("\n");

    const result = extractMermaidBlock(input);

    expect(result.mermaidCode).toBe("flowchart TD\n  A --> B");
    expect(result.remainingText).toBe("Here is the diagram:\n\nAnd some notes.");
  });

  it("picks mermaid-tagged block over generic code fence", () => {
    const input = [
      "```",
      "not mermaid",
      "```",
      "```mermaid",
      "sequenceDiagram",
      "  Alice->>Bob: Hi",
      "```"
    ].join("\n");

    const result = extractMermaidBlock(input);

    expect(result.mermaidCode).toBe("sequenceDiagram\n  Alice->>Bob: Hi");
    expect(result.remainingText).toBe("");
  });
});

