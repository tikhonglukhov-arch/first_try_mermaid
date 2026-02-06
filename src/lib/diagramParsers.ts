import type { DiagramType } from "@/types";

const TYPE_HEADER_REGEX: Record<DiagramType, RegExp> = {
  Flowchart: /^(flowchart|graph)\b/i,
  Sequence: /^sequenceDiagram\b/i,
  Gantt: /^gantt\b/i,
  Class: /^classDiagram\b/i,
  State: /^stateDiagram(?:-v2)?\b/i,
  ER: /^erDiagram\b/i,
  Journey: /^journey\b/i,
  Mindmap: /^mindmap\b/i
};

const TYPE_DEFAULT_HEADER: Record<DiagramType, string> = {
  Flowchart: "flowchart TD",
  Sequence: "sequenceDiagram",
  Gantt: "gantt",
  Class: "classDiagram",
  State: "stateDiagram-v2",
  ER: "erDiagram",
  Journey: "journey",
  Mindmap: "mindmap"
};

const TYPE_LOOSE_HEADER_REGEX: Record<DiagramType, RegExp> = {
  Flowchart: /^(flowchart|graph)\b/i,
  Sequence: /^sequence\s*diagram\b/i,
  Gantt: /^gantt\b/i,
  Class: /^class\s*diagram\b/i,
  State: /^stateDiagram(?:-v2)?(?:-v2)?\b/i,
  ER: /^er\s*diagram\b/i,
  Journey: /^journey\b/i,
  Mindmap: /^mindmap\b/i
};

export function matchesDiagramType(code: string, diagramType: DiagramType) {
  return TYPE_HEADER_REGEX[diagramType].test(code.trim());
}

export function sanitizeMermaidByType(rawCode: string, diagramType: DiagramType) {
  let code = normalizeLineEndings(rawCode);
  code = normalizeUnicodePunctuation(code);
  code = normalizeEscapedNewlines(code);
  code = sanitizeMultilineNodeLabels(code);
  code = ensureDiagramHeader(code, diagramType);
  code = splitMergedStatements(code);

  switch (diagramType) {
    case "Flowchart":
      code = ensureFlowchartNodeIds(code);
      code = repairBrokenFlowchartSyntax(code);
      code = normalizeFlowchartNodeLabels(code);
      code = splitFlowchartDirectionLine(code);
      code = splitMergedStatements(code);
      // Second-pass repair is needed because splitting may expose fresh dangling labels.
      code = repairBrokenFlowchartSyntax(code);
      code = normalizeFlowchartNodeLabels(code);
      code = stripUnnecessaryFlowchartQuotes(code);
      break;
    case "Sequence":
      code = normalizeSequenceLines(code);
      break;
    case "Gantt":
      code = normalizeGanttLines(code);
      break;
    case "Class":
      code = normalizeClassLines(code);
      break;
    case "State":
      code = normalizeStateLines(code);
      break;
    case "ER":
      code = normalizeErLines(code);
      break;
    case "Journey":
      code = normalizeJourneyLines(code);
      break;
    case "Mindmap":
      code = normalizeMindmapLines(code);
      break;
  }

  return code.trim();
}

function normalizeLineEndings(code: string) {
  return code.replace(/\r/g, "").replace(/\t/g, "  ").trim();
}

function normalizeUnicodePunctuation(code: string) {
  return code
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/\u00A0/g, " ");
}

function normalizeEscapedNewlines(code: string) {
  const closingByOpening: Record<string, string> = {
    "[": "]",
    "(": ")",
    "{": "}"
  };
  const openings = new Set(Object.keys(closingByOpening));
  const closings = new Set(Object.values(closingByOpening));
  const stack: string[] = [];
  let out = "";

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const next = code[i + 1];

    if (openings.has(ch)) {
      stack.push(ch);
      out += ch;
      continue;
    }
    if (closings.has(ch)) {
      const top = stack[stack.length - 1];
      if (top && closingByOpening[top] === ch) stack.pop();
      out += ch;
      continue;
    }

    if (ch === "\\" && next === "n") {
      out += stack.length > 0 ? "<br/>" : "\n";
      i += 1;
      continue;
    }

    out += ch;
  }

  return out;
}

function ensureDiagramHeader(code: string, diagramType: DiagramType) {
  const lines = code.split("\n");
  const firstNonEmptyIdx = lines.findIndex((line) => line.trim());
  if (firstNonEmptyIdx < 0) return TYPE_DEFAULT_HEADER[diagramType];

  const first = lines[firstNonEmptyIdx].trim();
  const hasKnownHeader = Object.values(TYPE_HEADER_REGEX).some((rx) => rx.test(first));
  if (hasKnownHeader) {
    lines[firstNonEmptyIdx] = TYPE_DEFAULT_HEADER[diagramType];
  } else if (TYPE_LOOSE_HEADER_REGEX[diagramType].test(first)) {
    lines[firstNonEmptyIdx] = TYPE_DEFAULT_HEADER[diagramType];
  } else {
    lines.splice(firstNonEmptyIdx, 0, TYPE_DEFAULT_HEADER[diagramType]);
  }

  // Remove accidental duplicate header lines at top.
  while (
    lines.length > firstNonEmptyIdx + 1 &&
    TYPE_HEADER_REGEX[diagramType].test(lines[firstNonEmptyIdx].trim()) &&
    TYPE_HEADER_REGEX[diagramType].test(lines[firstNonEmptyIdx + 1].trim())
  ) {
    lines.splice(firstNonEmptyIdx + 1, 1);
  }

  return lines.join("\n");
}

function splitMergedStatements(code: string) {
  return code
    .replace(
      /(\]|\)|\}|\"|[A-Za-z0-9_])\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-\.->|-.->)(?=\||\s|$)/g,
      "$1\n  $2 $3"
    )
    .replace(
      /(\[[^\]\n]*\]|\([^\)\n]*\)|\{[^\}\n]*\}|\"[^\\"\n]*\")\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-.->|-\.->)(?=\||\s|$)/g,
      "$1\n  $2 $3"
    );
}

function splitFlowchartDirectionLine(code: string) {
  return code.replace(
    /\b(direction\s+(?:TB|BT|LR|RL|TD))\s+([A-Za-z][A-Za-z0-9_]*(?:\[|\(|\{))/g,
    "$1\n  $2"
  );
}

function sanitizeMultilineNodeLabels(code: string) {
  const closingByOpening: Record<string, string> = {
    "[": "]",
    "(": ")",
    "{": "}"
  };
  const openings = new Set(Object.keys(closingByOpening));
  const closings = new Set(Object.values(closingByOpening));
  const stack: string[] = [];
  let out = "";

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    if (openings.has(ch)) {
      stack.push(ch);
      out += ch;
      continue;
    }
    if (closings.has(ch)) {
      const top = stack[stack.length - 1];
      if (top && closingByOpening[top] === ch) stack.pop();
      out += ch;
      continue;
    }
    if (ch === "\n" && stack.length > 0) {
      out += "<br/>";
      continue;
    }
    out += ch;
  }
  return out;
}

function normalizeFlowchartNodeLabels(code: string) {
  const sanitizeLabel = (raw: string) =>
    raw
      .replace(/\r?\n/g, "<br/>")
      .replace(/"/g, "'")
      .replace(/[\[\]\{\}]/g, (ch) => (ch === "[" || ch === "{" ? "(" : ")"))
      .trim();

  let out = code.replace(/([A-Za-z][A-Za-z0-9_]*)\[((?:[^\]\n]|\\.)*)\]/g, (_, id: string, label: string) => {
    const clean = sanitizeLabel(label);
    return clean ? `${id}["${clean}"]` : `${id}[]`;
  });

  out = out.replace(/([A-Za-z][A-Za-z0-9_]*)\{((?:[^\}\n]|\\.)*)\}/g, (_, id: string, label: string) => {
    const clean = sanitizeLabel(label);
    return clean ? `${id}{"${clean}"}` : `${id}{}`;
  });

  return out;
}

function stripUnnecessaryFlowchartQuotes(code: string) {
  const stripOuterQuoteLayers = (label: string) => {
    let out = label.trim();
    for (let i = 0; i < 4; i += 1) {
      if (
        (out.startsWith("'") && out.endsWith("'")) ||
        (out.startsWith('"') && out.endsWith('"'))
      ) {
        out = out.slice(1, -1).trim();
        continue;
      }
      break;
    }
    return out.replace(/^['"]+|['"]+$/g, "").trim();
  };

  const normalize = (label: string) =>
    stripOuterQuoteLayers(label.replace(/"/g, "'")).replace(/\s+/g, " ").trim();
  const keepQuoted = (label: string) => label.includes("<") || label.includes(">") || label.includes("|");

  let out = code.replace(/([A-Za-z][A-Za-z0-9_]*)\["((?:[^"\\]|\\.)*)"\]/g, (_m, id: string, raw: string) => {
    const label = normalize(raw);
    if (!label) return `${id}[]`;
    if (keepQuoted(label)) return `${id}["${label}"]`;
    return `${id}[${label}]`;
  });

  out = out.replace(/([A-Za-z][A-Za-z0-9_]*)\{"((?:[^"\\]|\\.)*)"\}/g, (_m, id: string, raw: string) => {
    const label = normalize(raw);
    if (!label) return `${id}{}`;
    if (keepQuoted(label)) return `${id}{"${label}"}`;
    return `${id}{${label}}`;
  });

  return out;
}

function ensureFlowchartNodeIds(code: string) {
  let autoId = 0;
  const nextId = () => `N${autoId++}`;
  const lines = code.split("\n");

  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (/^(classDef|class|style|linkStyle|subgraph|end|direction)\b/i.test(trimmed)) return line;

      let next = line;
      next = next.replace(/^(\s*)(\[[^\]\n]*\]|\([^\)\n]*\)|\{[^\}\n]*\})/, (_, ws: string, node: string) => {
        return `${ws}${nextId()}${node}`;
      });
      next = next.replace(
        /(-->|--|==>|==|-\.->|-.->)(\s*)(\[[^\]\n]*\]|\([^\)\n]*\)|\{[^\}\n]*\})/g,
        (_m: string, op: string, ws: string, node: string) => `${op}${ws}${nextId()}${node}`
      );
      return next;
    })
    .join("\n");
}

function repairBrokenFlowchartSyntax(code: string) {
  const lines = code.split("\n");
  return lines.map((line) => repairBrokenFlowchartLine(line)).join("\n");
}

function repairBrokenFlowchartLine(line: string) {
  const trimmed = line.trim();
  if (!trimmed) return line;
  if (/^(flowchart|graph|subgraph|end|classDef|class|style|linkStyle|direction)\b/i.test(trimmed)) {
    return line;
  }

  let fixed = line;

  // If an edge label has an unmatched pipe, degrade it to plain text suffix.
  const pipes = (fixed.match(/\|/g) ?? []).length;
  if (pipes % 2 === 1) {
    fixed = fixed.replace(/\|([^|]*)$/, ": $1");
  }

  // Close unclosed node labels before next statement starts on the same line.
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\["([^"\]\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-\.->|-.->)(?=\||\s|$)/g,
    '$1["$2"]\n  $3 $4'
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\[([^\]\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-\.->|-.->)(?=\||\s|$)/g,
    "$1[$2]\n  $3 $4"
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\{"([^"\}\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-\.->|-.->)(?=\||\s|$)/g,
    '$1{"$2"}\n  $3 $4'
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\{([^\}\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-\.->|-.->)(?=\||\s|$)/g,
    "$1{$2}\n  $3 $4"
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\("([^"\)\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-\.->|-.->)(?=\||\s|$)/g,
    '$1("$2")\n  $3 $4'
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\(([^)\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s+(-->|--|==>|==|-\.->|-.->)(?=\||\s|$)/g,
    "$1($2)\n  $3 $4"
  );

  // Split when another node declaration starts right after unclosed label text.
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\["([^"\]\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s*(?=\[|\{|\()/g,
    '$1["$2"]\n  $3'
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\[([^\]\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s*(?=\[|\{|\()/g,
    "$1[$2]\n  $3"
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\{"([^"\}\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s*(?=\[|\{|\()/g,
    '$1{"$2"}\n  $3'
  );
  fixed = fixed.replace(
    /([A-Za-z][A-Za-z0-9_]*)\{([^\}\n]*)\s+([A-Za-z][A-Za-z0-9_]*)\s*(?=\[|\{|\()/g,
    "$1{$2}\n  $3"
  );

  // Close common unclosed node forms at line end.
  fixed = fixed.replace(/([A-Za-z][A-Za-z0-9_]*)\["([^"\]\n]*)$/g, (_m, id: string, label: string) => {
    return `${id}["${sanitizeOpenLabelTail(label)}"]`;
  });
  fixed = fixed.replace(/([A-Za-z][A-Za-z0-9_]*)\[([^\]\n]*)$/g, (_m, id: string, label: string) => {
    return `${id}[${sanitizeOpenLabelTail(label)}]`;
  });
  fixed = fixed.replace(/([A-Za-z][A-Za-z0-9_]*)\{"([^"\}\n]*)$/g, (_m, id: string, label: string) => {
    return `${id}{"${sanitizeOpenLabelTail(label)}"}`;
  });
  fixed = fixed.replace(/([A-Za-z][A-Za-z0-9_]*)\{([^\}\n]*)$/g, (_m, id: string, label: string) => {
    return `${id}{${sanitizeOpenLabelTail(label)}}`;
  });
  fixed = fixed.replace(/([A-Za-z][A-Za-z0-9_]*)\("([^"\)\n]*)$/g, (_m, id: string, label: string) => {
    return `${id}("${sanitizeOpenLabelTail(label)}")`;
  });
  fixed = fixed.replace(/([A-Za-z][A-Za-z0-9_]*)\(([^)\n]*)$/g, (_m, id: string, label: string) => {
    return `${id}(${sanitizeOpenLabelTail(label)})`;
  });

  return fixed;
}

function sanitizeOpenLabelTail(label: string) {
  return label
    .replace(/["]/g, "'")
    .replace(/[\[\]\{\}]/g, (ch) => (ch === "[" || ch === "{" ? "(" : ")"))
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSequenceLines(code: string) {
  const lines = code.split("\n");
  return lines
    .map((line, idx) => {
      if (idx === 0) return line;
      return line
        .replace(/\s+(->>|-->>|-x|--x|->|-->)+\s+/g, (m) => m.trim())
        .replace(/^(\s*[A-Za-z][A-Za-z0-9_]*)\s*->\s*([A-Za-z][A-Za-z0-9_]*)(\s*:)/, "$1->>$2$3");
    })
    .join("\n");
}

function normalizeGanttLines(code: string) {
  const lines = code.split("\n");
  if (!lines.some((line) => /^\s*dateFormat\b/i.test(line))) {
    lines.splice(1, 0, "  dateFormat YYYY-MM-DD");
  }
  return lines.join("\n");
}

function normalizeClassLines(code: string) {
  const lines = code.split("\n");
  const firstNonEmptyIdx = lines.findIndex((line) => line.trim());
  if (firstNonEmptyIdx >= 0 && TYPE_LOOSE_HEADER_REGEX.Class.test(lines[firstNonEmptyIdx].trim())) {
    lines[firstNonEmptyIdx] = "classDiagram";
  }
  return lines
    .map((line) => line.replace(/[ \t]+(<\|--|\*--|o--|--|..|<\|..|..>)[ \t]+/g, (_m, op: string) => op))
    .join("\n");
}

function normalizeStateLines(code: string) {
  const lines = code.split("\n");
  const firstNonEmptyIdx = lines.findIndex((line) => line.trim());
  if (firstNonEmptyIdx >= 0 && /^stateDiagram(?:-v2)?(?:-v2)?\b/i.test(lines[firstNonEmptyIdx].trim())) {
    lines[firstNonEmptyIdx] = "stateDiagram-v2";
  }
  return lines.join("\n");
}

function normalizeErLines(code: string) {
  const lines = code.split("\n");
  const firstNonEmptyIdx = lines.findIndex((line) => line.trim());
  if (firstNonEmptyIdx >= 0 && TYPE_LOOSE_HEADER_REGEX.ER.test(lines[firstNonEmptyIdx].trim())) {
    lines[firstNonEmptyIdx] = "erDiagram";
  }
  return lines
    .map((line) =>
      line.replace(/[ \t]+(\|\|--o\{|\|\|--\|\||\}o--\|\||\}o--o\{)[ \t]+/g, (_m, op: string) => op)
    )
    .join("\n");
}

function normalizeJourneyLines(code: string) {
  const lines = code.split("\n");
  return lines
    .map((line, idx) => {
      if (idx === 0) return line;
      if (/^\s*section\b/i.test(line) || !line.trim()) return line;
      if (/^\s*[^:]+:\s*\d+\s*:\s*.+$/.test(line)) return line;
      if (/^\s*[^:]+:\s*\d+\s*$/.test(line)) return `${line}: User`;
      if (/^\s*[^:]+$/.test(line)) return `${line}: 3: User`;
      return line;
    })
    .join("\n");
}

function normalizeMindmapLines(code: string) {
  const lines = code.split("\n");
  const hasRoot = lines.some((line, idx) => idx > 0 && /^\s*root\(\(.+\)\)\s*$/i.test(line));
  if (hasRoot) return code;
  return `${lines[0]}\n  root((Topic))\n${lines.slice(1).join("\n")}`.trim();
}
