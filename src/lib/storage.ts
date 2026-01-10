import type { ChatMessage, ChatSession, Settings } from "@/types";

const STORAGE_KEY = "mermaid_chat_state_v1";

export interface PersistedStateV1 {
  version: 1;
  settings: Settings;
  messages: ChatMessage[];
  mermaidCode: string;
}

export interface PersistedStateV2 {
  version: 2;
  settings: Settings;
  sessions: ChatSession[];
  activeSessionId: string;
}

export interface PersistedStateV3 {
  version: 3;
  settings: Settings;
  sessions: ChatSession[];
  activeSessionId: string;
}

export function loadState(): PersistedStateV1 | PersistedStateV2 | PersistedStateV3 | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedStateV1 | PersistedStateV2 | PersistedStateV3;
    if (parsed?.version === 1) {
      if (!parsed.settings || !Array.isArray(parsed.messages) || typeof parsed.mermaidCode !== "string") {
        return null;
      }
      return parsed;
    }
    if (parsed?.version === 2 || parsed?.version === 3) {
      if (!parsed.settings || !Array.isArray(parsed.sessions) || !parsed.activeSessionId) {
        return null;
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveState(state: PersistedStateV1 | PersistedStateV2 | PersistedStateV3) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
