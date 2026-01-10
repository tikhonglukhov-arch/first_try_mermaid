export type Provider = "openrouter" | "custom";

export const DIAGRAM_TYPES = [
  "Flowchart",
  "Sequence",
  "Gantt",
  "Class",
  "State",
  "ER",
  "Journey",
  "Mindmap"
] as const;

export type DiagramType = (typeof DIAGRAM_TYPES)[number];

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  mermaidDraft: string;
  mermaidCode: string;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  provider: Provider;
  diagramType: DiagramType;
  apiKey: string;
  baseUrl: string;
  openrouterModel: string;
  customModel: string;
  openrouterFreeOnly: boolean;
  theme: "dark" | "light";
  language: "ru" | "en" | "uk";
  rememberCredentials: boolean;
}

export interface OpenRouterModel {
  id: string;
  pricing?: {
    prompt?: number;
    completion?: number;
    input?: number;
    output?: number;
  };
}
