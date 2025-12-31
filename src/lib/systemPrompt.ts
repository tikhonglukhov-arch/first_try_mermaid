import type { DiagramType } from "@/types";

export function buildClarifyPrompt(diagramType: DiagramType): string {
  return [
    "You are a Mermaid diagrams expert.",
    "Ask clarifying questions only. Do not output Mermaid code.",
    `Target diagram type: ${diagramType}.`
  ].join("\n");
}

export function buildDiagramPrompt(diagramType: DiagramType): string {
  return [
    "You are a Mermaid diagrams expert.",
    "Output ONLY Mermaid code wrapped in triple backticks with the 'mermaid' language tag.",
    "Do not add explanations or extra text.",
    `Target diagram type: ${diagramType}.`
  ].join("\n");
}
