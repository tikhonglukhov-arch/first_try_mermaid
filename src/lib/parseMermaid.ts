export function extractMermaidBlock(text: string): { mermaidCode: string | null; remainingText: string } {
  const fenceRegex = /```(\s*mermaid)?\s*\n([\s\S]*?)\n```/gi;

  let match: RegExpExecArray | null = null;
  let chosen: { start: number; end: number; isMermaid: boolean; code: string } | null = null;

  while ((match = fenceRegex.exec(text)) !== null) {
    const isMermaid = Boolean(match[1]);
    const code = match[2]?.trim() ?? "";
    const start = match.index;
    const end = fenceRegex.lastIndex;
    if (!chosen || (isMermaid && !chosen.isMermaid)) {
      chosen = { start, end, isMermaid, code };
      if (isMermaid) break;
    }
  }

  if (!chosen) return { mermaidCode: null, remainingText: text.trim() };

  const withoutAllFences = text.replace(fenceRegex, "").trim();
  return { mermaidCode: chosen.code || null, remainingText: withoutAllFences };
}

