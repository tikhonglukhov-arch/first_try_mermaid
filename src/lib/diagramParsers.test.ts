import { describe, expect, it } from "vitest";
import { matchesDiagramType, sanitizeMermaidByType } from "./diagramParsers";
import type { DiagramType } from "@/types";

describe("diagramParsers", () => {
  it("normalizes flowchart glitches: missing ids, merged statements, raw labels", () => {
    const raw = [
      "flowchart TD",
      "[Старт 1936: Германия (исторический билд)] --> B{Роль/стиль}",
      "direction TD S0[Старт]",
      "B --> [Путь QE]"
    ].join("\n");

    const out = sanitizeMermaidByType(raw, "Flowchart");

    expect(out).toContain("flowchart TD");
    expect(out).toMatch(/N\d+\[.*Старт 1936: Германия \(исторический билд\).*\] --> B\{.*Роль\/стиль.*\}/);
    expect(out).toContain("direction TD");
    expect(out).toMatch(/S0\[.*Старт.*\]/);
    expect(out).toMatch(/B --> N\d+\[.*Путь QE.*\]/);
  });

  it("splits merged flowchart statements with edge labels", () => {
    const raw = [
      "flowchart TD",
      `H1{"Вопрос?"} H2 -->|Да (Судеты/Мюнхен)| H2a[Действие]`
    ].join("\n");

    const out = sanitizeMermaidByType(raw, "Flowchart");
    expect(out).toContain("H2 -->|Да (Судеты/Мюнхен)| H2a");
    expect(out).toMatch(/H1\{.*Вопрос\?.*\}\n\s+H2 -->\|Да \(Судеты\/Мюнхен\)\| H2a/);
  });

  it("handles escaped \\n inside labels and outside as real line breaks", () => {
    const raw = "flowchart TD\nA[Line 1\\nLine 2] --> B\\nB --> C";
    const out = sanitizeMermaidByType(raw, "Flowchart");

    expect(out).toMatch(/A\[".*Line 1<br\/>Line 2.*"\] --> B/);
    expect(out).toMatch(/B --> C/);
  });

  it("repairs unclosed quoted flowchart node labels from real model glitch", () => {
    const raw = [
      "flowchart TD",
      `G -->|Не хватает МЭК (фабрики)| GE0["'Стр`
    ].join("\n");
    const out = sanitizeMermaidByType(raw, "Flowchart");

    expect(out).toMatch(/GE0\[.*Стр.*\]$/m);
  });

  it("repairs unclosed quoted label before next flowchart statement", () => {
    const raw = [
      "flowchart TD",
      `A0{"Старт?"} A1 -->|Одиночка (ИИ)| A2["''Можно ги A3 -->|Дальше| A4[Финиш]`
    ].join("\n");
    const out = sanitizeMermaidByType(raw, "Flowchart");

    expect(out).toMatch(/A2\[.*\]/);
    expect(out).toMatch(/A3 -->\|Дальше\| A4\[.*Финиш.*\]/);
    expect(out).toMatch(/A2\[.*\]\n\s+A3 -->\|Дальше\| A4\[.*Финиш.*\]/);
  });

  it("repairs broken flowchart line with dangling quoted label", () => {
    const raw = [
      "flowchart TD",
      `A1 -->|Одиночка (ИИ)| A2["''Можно ги`
    ].join("\n");
    const out = sanitizeMermaidByType(raw, "Flowchart");
    expect(out).toMatch(/A2\[.*Можно ги.*\]$/m);
  });

  it("repairs dangling target label after edge label", () => {
    const raw = [
      "flowchart TD",
      `A8{"Идеология?"} A8 -->|Фашизм (исторический)| B1["`
    ].join("\n");
    const out = sanitizeMermaidByType(raw, "Flowchart");

    expect(out).toMatch(/A8 -->\|Фашизм \(исторический\)\| B1\[(.*)?\]/);
  });

  it("removes unnecessary quotes from simple flowchart labels", () => {
    const raw = [
      "flowchart TD",
      `A["Старт"] --> B{"Выбор"}`
    ].join("\n");
    const out = sanitizeMermaidByType(raw, "Flowchart");

    expect(out).toContain("A[Старт] --> B{Выбор}");
  });

  it("keeps quotes when flowchart label contains special tag content", () => {
    const raw = [
      "flowchart TD",
      `A["Строка 1<br/>Строка 2"] --> B`
    ].join("\n");
    const out = sanitizeMermaidByType(raw, "Flowchart");

    expect(out).toContain(`A["`);
    expect(out).toContain("<br/>");
  });

  it("normalizes unicode punctuation in labels", () => {
    const raw = `flowchart TD\nA["“умные” кавычки — тест"] --> B`;
    const out = sanitizeMermaidByType(raw, "Flowchart");
    expect(out).toMatch(/A\[.*умные.*кавычки - тест.*\] --> B/);
  });

  it("normalizes sequence header and arrows", () => {
    const raw = ["flowchart TD", "Alice -> Bob : ping"].join("\n");
    const out = sanitizeMermaidByType(raw, "Sequence");

    expect(out.startsWith("sequenceDiagram")).toBe(true);
    expect(out).toContain("Alice->>Bob : ping");
  });

  it("normalizes loose sequence header", () => {
    const raw = ["sequence diagram", "A -> B : hi"].join("\n");
    const out = sanitizeMermaidByType(raw, "Sequence");
    expect(out.startsWith("sequenceDiagram")).toBe(true);
  });

  it("adds dateFormat for gantt", () => {
    const out = sanitizeMermaidByType("gantt\nsection Build\nTask :a1, 2025-01-01, 1d", "Gantt");
    expect(out).toContain("dateFormat YYYY-MM-DD");
  });

  it("keeps single gantt header without duplication", () => {
    const out = sanitizeMermaidByType("gantt\ngantt\nsection Build", "Gantt");
    expect(out.split("\n").filter((line) => line.trim() === "gantt")).toHaveLength(1);
  });

  it("normalizes class header", () => {
    const out = sanitizeMermaidByType("class diagram\nclass User", "Class");
    expect(out.startsWith("classDiagram")).toBe(true);
    expect(out.split("\n").filter((line) => line.trim() === "classDiagram")).toHaveLength(1);
  });

  it("normalizes state header to v2", () => {
    const out = sanitizeMermaidByType("stateDiagram\n[*] --> A", "State");
    expect(out.startsWith("stateDiagram-v2")).toBe(true);
    expect(out.startsWith("stateDiagram-v2-v2")).toBe(false);
  });

  it("normalizes repeated state header suffix", () => {
    const out = sanitizeMermaidByType("stateDiagram-v2-v2\n[*] --> A", "State");
    expect(out.startsWith("stateDiagram-v2")).toBe(true);
    expect(out.startsWith("stateDiagram-v2-v2")).toBe(false);
  });

  it("normalizes ER header", () => {
    const out = sanitizeMermaidByType("ER Diagram\nA ||--o{ B : has", "ER");
    expect(out.startsWith("erDiagram")).toBe(true);
    expect(out.split("\n").filter((line) => line.trim() === "erDiagram")).toHaveLength(1);
    expect(out).toContain("A||--o{B : has");
  });

  it("normalizes class and ER duplicated headers", () => {
    const classOut = sanitizeMermaidByType("classDiagram\nclassDiagram\nclass A", "Class");
    expect(classOut.split("\n").filter((line) => line.trim() === "classDiagram")).toHaveLength(1);

    const erOut = sanitizeMermaidByType("erDiagram\nerDiagram\nA ||--o{ B : x", "ER");
    expect(erOut.split("\n").filter((line) => line.trim() === "erDiagram")).toHaveLength(1);
  });

  it("fills journey score/actor when omitted", () => {
    const out = sanitizeMermaidByType("journey\nsection Main\nШаг один", "Journey");
    expect(out).toContain("Шаг один: 3: User");
  });

  it("adds root for mindmap when missing", () => {
    const out = sanitizeMermaidByType("mindmap\n  Topic", "Mindmap");
    expect(out).toContain("root((Topic))");
  });

  it("forces selected type header", () => {
    const types: DiagramType[] = [
      "Flowchart",
      "Sequence",
      "Gantt",
      "Class",
      "State",
      "ER",
      "Journey",
      "Mindmap"
    ];

    for (const type of types) {
      const out = sanitizeMermaidByType("flowchart TD\nA-->B", type);
      expect(matchesDiagramType(out, type)).toBe(true);
    }
  });
});
