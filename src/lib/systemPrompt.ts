import type { DiagramType } from "@/types";

export function buildClarifyPrompt(diagramType: DiagramType): string {
  return [
    "You are a Mermaid diagrams expert.",
    "Ask clarifying questions only. Do not output Mermaid code.",
    `Target diagram type: ${diagramType}.`
  ].join("\n");
}

export function buildDiagramPrompt(diagramType: DiagramType): string {
  const syntaxGuide = buildSyntaxGuide(diagramType);
  return [
    "You are a Mermaid diagrams expert.",
    "Output ONLY Mermaid code wrapped in triple backticks with the 'mermaid' language tag.",
    "Do not add explanations or extra text.",
    "Never output partial lines. Each statement must be on its own line.",
    "Use stable ASCII IDs for nodes/classes/entities (A1, B2, USER_1).",
    "Do not place two Mermaid statements on one line.",
    "Keep labels closed and balanced: [], {}, (), and quotes must always be closed.",
    "When using edge labels in flowchart, always use balanced pipes: -->|label| Target",
    "If uncertain, prefer simpler valid syntax over complex invalid syntax.",
    `Syntax checklist for ${diagramType}: ${syntaxGuide}`,
    `Target diagram type: ${diagramType}.`
  ].join("\n");
}

export function buildSyntaxGuide(diagramType: DiagramType): string {
  switch (diagramType) {
    case "Flowchart":
      return [
        "Start with 'flowchart TD|LR|TB'.",
        "Prefer node form without quotes: ID[Label], ID{Decision}.",
        "Use quoted labels only when really needed for special content.",
        "Edge form: ID --> ID or ID -->|label| ID.",
        "No bare labels without ID."
      ].join(" ");
    case "Sequence":
      return [
        "Start with 'sequenceDiagram'.",
        "Use participants first: participant A as Name.",
        "Messages: A->>B: text or A-->>B: text."
      ].join(" ");
    case "Gantt":
      return [
        "Start with 'gantt'.",
        "Include 'dateFormat YYYY-MM-DD'.",
        "Tasks: Name :id, YYYY-MM-DD, 1d or after id."
      ].join(" ");
    case "Class":
      return [
        "Start with 'classDiagram'.",
        "Define classes with 'class Name'.",
        "Relations use valid operators like '--', '<|--', '*--', 'o--'."
      ].join(" ");
    case "State":
      return [
        "Start with 'stateDiagram-v2'.",
        "Transitions: StateA --> StateB.",
        "Use [*] for start/end only."
      ].join(" ");
    case "ER":
      return [
        "Start with 'erDiagram'.",
        "Entity names uppercase with blocks for fields.",
        "Relations use valid ER operators like '||--o{'."
      ].join(" ");
    case "Journey":
      return [
        "Start with 'journey'.",
        "Use section blocks.",
        "Each step: Text: score: actor."
      ].join(" ");
    case "Mindmap":
      return [
        "Start with 'mindmap'.",
        "Include root((Topic)).",
        "Children are indentation-based only."
      ].join(" ");
    default:
      return "Use the exact Mermaid grammar for the selected diagram type.";
  }
}
