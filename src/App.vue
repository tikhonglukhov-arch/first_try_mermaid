<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import HeaderBar from "@/components/HeaderBar.vue";
import ChatPane from "@/components/ChatPane.vue";
import ChatSidebar from "@/components/ChatSidebar.vue";
import MermaidEditor from "@/components/MermaidEditor.vue";
import MermaidPreview from "@/components/MermaidPreview.vue";
import SettingsModal from "@/components/SettingsModal.vue";
import type { ChatMessage, ChatSession, OpenRouterModel, Settings } from "@/types";
import { buildClarifyPrompt, buildDiagramPrompt, buildSyntaxGuide } from "@/lib/systemPrompt";
import { t } from "@/lib/i18n";
import mermaid from "mermaid";
import {
  checkOpenAIConnection,
  createChatCompletion,
  fetchOpenAIModels,
  fetchOpenRouterModels,
  type OpenAIMessage
} from "@/lib/openaiClient";
import { extractMermaidBlock } from "@/lib/parseMermaid";
import { matchesDiagramType, sanitizeMermaidByType } from "@/lib/diagramParsers";
import { loadState, saveState } from "@/lib/storage";

function nowId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

const defaults: Settings = {
  provider: "openrouter",
  diagramType: "Flowchart",
  apiKey: "",
  baseUrl: "https://openrouter.ai/api/v1",
  openrouterModel: "",
  customModel: "",
  openrouterFreeOnly: false,
  theme: "dark",
  language: "ru",
  rememberCredentials: true
};

const persisted = loadState();

const settings = reactive<Settings>({ ...defaults, ...(persisted?.settings ?? {}) });
const defaultMermaidCode =
  "flowchart TD\n  A[Describe your system] --> B{AI asks clarifying questions}\n  B -->|Enough info| C[Mermaid code]\n  B -->|Not enough| A";
const FIX_RETRY_BACKOFF_MS = 500;
const MAX_FIX_TOTAL_MS = 45000;
const MAX_FIX_STAGNATION = 8;

function defaultChatTitle() {
  return t(settings.language, "sidebar.newChat");
}

const initialSession: ChatSession = {
  id: nowId(),
  title: defaultChatTitle(),
  messages: persisted && "messages" in persisted ? persisted.messages : [],
  mermaidDraft:
    persisted && "mermaidCode" in persisted ? persisted.mermaidCode : defaultMermaidCode,
  mermaidCode: persisted && "mermaidCode" in persisted ? persisted.mermaidCode : defaultMermaidCode,
  createdAt: Date.now(),
  updatedAt: Date.now()
};

const loadedSessions =
  persisted && "sessions" in persisted ? persisted.sessions : [initialSession];
const normalizedSessions = (loadedSessions.length ? loadedSessions : [initialSession]).map((s) => ({
  ...s,
  mermaidDraft: (s as any).mermaidDraft ?? s.mermaidCode ?? defaultMermaidCode,
  mermaidCode: s.mermaidCode ?? defaultMermaidCode
}));
const sessions = ref<ChatSession[]>(normalizedSessions);
const initialActiveSessionId = (() => {
  if (persisted && "activeSessionId" in persisted) {
    const match = sessions.value.find((s) => s.id === persisted.activeSessionId);
    if (match) return persisted.activeSessionId;
  }
  return sessions.value[0].id;
})();
const activeSessionId = ref<string>(initialActiveSessionId);

const settingsOpen = ref(false);
const sidebarOpen = ref(false);
const isSending = ref(false);
const isBuilding = ref(false);
const openRouterModels = ref<OpenRouterModel[]>([]);
const modelsLoading = ref(false);
const proxyStatus = ref<"idle" | "checking" | "connected" | "failed">("idle");
const proxyError = ref<string>("");
const customModels = ref<string[]>([]);
const customModelsLoading = ref(false);
const customModelsError = ref<string>("");
const mermaidError = ref<string>("");

const activeSession = computed(() => {
  return sessions.value.find((s) => s.id === activeSessionId.value) ?? sessions.value[0];
});

const messages = computed<ChatMessage[]>({
  get() {
    return activeSession.value?.messages ?? [];
  },
  set(next) {
    if (!activeSession.value) return;
    updateSession(activeSession.value.id, { messages: next });
  }
});

const mermaidDraft = computed<string>({
  get() {
    return activeSession.value?.mermaidDraft ?? defaultMermaidCode;
  },
  set(next) {
    if (!activeSession.value) return;
    updateSession(activeSession.value.id, { mermaidDraft: next });
  }
});

const mermaidCode = computed<string>({
  get() {
    return activeSession.value?.mermaidCode ?? defaultMermaidCode;
  },
  set(next) {
    if (!activeSession.value) return;
    updateSession(activeSession.value.id, { mermaidCode: next });
  }
});

const selectedModel = computed(() =>
  settings.provider === "openrouter" ? settings.openrouterModel : settings.customModel
);

const effectiveBaseUrl = computed(() =>
  settings.provider === "openrouter" ? "https://openrouter.ai/api/v1" : settings.baseUrl
);

watch(
  () => settings.baseUrl,
  (value) => {
    if (settings.provider !== "custom") return;
    const trimmed = value.trim();
    if (!trimmed || /\/v1\/?$/.test(trimmed)) return;
    settings.baseUrl = `${trimmed.replace(/\/+$/, "")}/v1`;
  }
);

watch(
  () => settings.theme,
  (theme) => {
    document.documentElement.classList.toggle("theme-light", theme === "light");
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: theme === "light" ? "neutral" : "dark"
    });
  },
  { immediate: true }
);

async function refreshModels() {
  if (settings.provider !== "openrouter") return;
  modelsLoading.value = true;
  try {
    const models = await fetchOpenRouterModels(settings.apiKey);
    openRouterModels.value = models;
    syncSelectedOpenRouterModel();
  } finally {
    modelsLoading.value = false;
  }
}

onMounted(() => {
  if (settings.provider === "openrouter") void refreshModels();
});

watch(
  () => settings.provider,
  (p) => {
    if (p === "openrouter") void refreshModels();
    if (p === "custom") void refreshCustomModels();
    if (p !== "custom") proxyStatus.value = "idle";
  }
);

const filteredOpenRouterModels = computed(() => {
  if (!settings.openrouterFreeOnly) return openRouterModels.value;
  return openRouterModels.value.filter(isFreeOpenRouterModel);
});

function isFreeOpenRouterModel(model: OpenRouterModel) {
  const pricing = model.pricing;
  if (!pricing) return false;
  const prompt = toNumber(pricing.prompt);
  const completion = toNumber(pricing.completion);
  const input = toNumber(pricing.input);
  const output = toNumber(pricing.output);
  if (prompt !== null && completion !== null) return prompt === 0 && completion === 0;
  if (input !== null && output !== null) return input === 0 && output === 0;
  return false;
}

function toNumber(value: unknown) {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function syncSelectedOpenRouterModel() {
  if (settings.provider !== "openrouter") return;
  const list = filteredOpenRouterModels.value;
  if (list.length === 0) return;
  if (!settings.openrouterModel || !list.some((m) => m.id === settings.openrouterModel)) {
    settings.openrouterModel = list[0].id;
  }
}

watch([filteredOpenRouterModels, () => settings.openrouterFreeOnly], () => {
  syncSelectedOpenRouterModel();
});

async function checkProxy() {
  if (settings.provider !== "custom") return;
  const baseUrl = settings.baseUrl.trim();
  if (!baseUrl) {
    proxyStatus.value = "failed";
    proxyError.value = t(settings.language, "settings.proxy.missingBaseUrl");
    return;
  }
  proxyStatus.value = "checking";
  proxyError.value = "";
  try {
    await checkOpenAIConnection(baseUrl, settings.apiKey);
    proxyStatus.value = "connected";
  } catch (e: any) {
    proxyStatus.value = "failed";
    proxyError.value =
      e?.message ? String(e.message) : t(settings.language, "settings.proxy.checkFailed");
  }
}

async function refreshCustomModels() {
  if (settings.provider !== "custom") return;
  const baseUrl = effectiveBaseUrl.value.trim();
  if (!baseUrl) return;
  customModelsLoading.value = true;
  customModelsError.value = "";
  try {
    const models = await fetchOpenAIModels(baseUrl, settings.apiKey);
    customModels.value = models;
    if (!settings.customModel && models.length > 0) settings.customModel = models[0];
    if (models.length === 0) {
      customModelsError.value = t(settings.language, "settings.models.empty");
    }
  } catch (e: any) {
    customModelsError.value =
      e?.message ? String(e.message) : t(settings.language, "settings.models.failed");
  } finally {
    customModelsLoading.value = false;
  }
}

function pushMessage(role: ChatMessage["role"], content: string) {
  const next = { id: nowId(), role, content, createdAt: Date.now() };
  messages.value = [...messages.value, next];
  if (activeSession.value) {
    updateSession(activeSession.value.id, { updatedAt: Date.now() });
  }
}

function startNewChat() {
  const session: ChatSession = {
    id: nowId(),
    title: defaultChatTitle(),
    messages: [],
    mermaidDraft: defaultMermaidCode,
    mermaidCode: defaultMermaidCode,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  sessions.value = [session, ...sessions.value];
  activeSessionId.value = session.id;
}

function selectSession(id: string) {
  activeSessionId.value = id;
}

function deleteSession(id: string) {
  if (sessions.value.length <= 1) {
    startNewChat();
  }
  const next = sessions.value.filter((s) => s.id !== id);
  sessions.value = next.length ? next : sessions.value;
  if (activeSessionId.value === id) {
    activeSessionId.value = sessions.value[0]?.id ?? activeSessionId.value;
  }
}

function updateSession(id: string, patch: Partial<ChatSession>) {
  sessions.value = sessions.value.map((s) =>
    s.id === id ? { ...s, ...patch, updatedAt: Date.now() } : s
  );
}

function autoTitleSessionFromReply(rawReply: string) {
  const session = activeSession.value;
  if (!session || session.title !== defaultChatTitle()) return;
  const line = rawReply.split("\n").find((l) => l.trim().length > 0) ?? defaultChatTitle();
  const title = line.replace(/[`]/g, "").trim().slice(0, 48);
  updateSession(session.id, { title: title || defaultChatTitle() });
}

async function sendUserMessage(text: string) {
  pushMessage("user", text);
  const model = selectedModel.value.trim();
  if (!model) {
    pushMessage("assistant", t(settings.language, "app.pickModel"));
    return;
  }

  const baseUrl = effectiveBaseUrl.value.trim();
  if (!baseUrl) {
    pushMessage("assistant", t(settings.language, "app.setBaseUrl"));
    return;
  }

  isSending.value = true;
  try {
    const system = buildClarifyPrompt(settings.diagramType);
    const chat: OpenAIMessage[] = [
      { role: "system", content: system },
      ...messages.value.map((m) => ({ role: m.role, content: m.content }))
    ];

    const reply = await createChatCompletion({
      baseUrl,
      apiKey: settings.apiKey,
      model,
      messages: chat
    });

    pushMessage("assistant", reply.trim());
    autoTitleSessionFromReply(reply);
  } catch (e: any) {
    pushMessage(
      "assistant",
      `${t(settings.language, "app.requestFailed")}: ${e?.message ? String(e.message) : String(e)}`
    );
  } finally {
    isSending.value = false;
  }
}

async function buildDiagram() {
  if (messages.value.length === 0) return;
  const model = selectedModel.value.trim();
  if (!model) {
    return;
  }

  const baseUrl = effectiveBaseUrl.value.trim();
  if (!baseUrl) {
    return;
  }

  isBuilding.value = true;
  try {
    const system = buildDiagramPrompt(settings.diagramType);
    const chat: OpenAIMessage[] = [
      { role: "system", content: system },
      ...messages.value.map((m) => ({ role: m.role, content: m.content }))
    ];

    const reply = await createChatCompletion({
      baseUrl,
      apiKey: settings.apiKey,
      model,
      messages: chat
    });

    const { mermaidCode: extracted } = extractMermaidBlock(reply);
    if (extracted) {
      const fixedCode = await fixMermaidUntilValid(extracted);
      mermaidDraft.value = fixedCode;
    }
    autoTitleSessionFromReply(reply);
  } catch (e: any) {
    mermaidError.value = e?.message ? String(e.message) : t(settings.language, "editor.invalid");
  } finally {
    isBuilding.value = false;
  }
}

let validateTimer: number | null = null;
watch(
  mermaidDraft,
  (code) => {
    if (validateTimer) window.clearTimeout(validateTimer);
    validateTimer = window.setTimeout(() => {
      validateMermaid(code);
    }, 250);
  },
  { immediate: true }
);

async function validateMermaid(code: string) {
  const trimmed = code.trim();
  if (!trimmed) {
    mermaidError.value = "";
    mermaidCode.value = "";
    return;
  }
  try {
    await mermaid.parse(trimmed);
    mermaidError.value = "";
    mermaidCode.value = code;
  } catch (e: any) {
    mermaidError.value =
      e?.message ? String(e.message) : t(settings.language, "editor.invalid");
  }
}

async function tryParseMermaid(code: string): Promise<string | null> {
  const trimmed = code.trim();
  if (!trimmed) return t(settings.language, "editor.invalid");
  try {
    await mermaid.parse(trimmed);
    return null;
  } catch (e: any) {
    return e?.message ? String(e.message) : t(settings.language, "editor.invalid");
  }
}

async function tryValidateForSelectedType(code: string): Promise<string | null> {
  const parseError = await tryParseMermaid(code);
  if (parseError) return parseError;
  if (!matchesDiagramType(code, settings.diagramType)) {
    return `Diagram type mismatch: expected ${settings.diagramType}`;
  }
  return null;
}

async function tryFixMermaid(code: string, error: string): Promise<string | null> {
  const model = selectedModel.value.trim();
  const baseUrl = effectiveBaseUrl.value.trim();
  if (!model || !baseUrl) return null;
  const system = [
    "You are a Mermaid syntax fixer.",
    "Return ONLY corrected Mermaid code wrapped in triple backticks with the 'mermaid' language tag.",
    "Do not add explanations.",
    "Keep each statement on its own line.",
    "Fix broken links/line breaks and keep valid syntax for the selected Mermaid diagram type.",
    "Do not change business meaning; only repair syntax and minimal structure needed for validity.",
    `Type syntax checklist: ${buildSyntaxGuide(settings.diagramType)}`,
    `Required diagram type: ${settings.diagramType}.`
  ].join("\n");
  const user = [
    "Fix the Mermaid code so it parses without errors.",
    `Error: ${error}`,
    "Code:",
    "```mermaid",
    code,
    "```"
  ].join("\n");
  try {
    const reply = await createChatCompletion({
      baseUrl,
      apiKey: settings.apiKey,
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    });
    const { mermaidCode: extracted } = extractMermaidBlock(reply);
    if (!extracted) return null;
    const check = await tryValidateForSelectedType(extracted);
    return check ? null : extracted;
  } catch {
    return null;
  }
}

async function fixMermaidUntilValid(initialCode: string): Promise<string> {
  let current = sanitizeMermaidByType(initialCode, settings.diagramType);
  let stagnationCount = 0;
  const startedAt = Date.now();
  let lastError = t(settings.language, "editor.invalid");

  // Keep fixing until Mermaid parser accepts the diagram.
  while (true) {
    const parseError = await tryValidateForSelectedType(current);
    if (!parseError) return current;
    lastError = parseError;

    if (Date.now() - startedAt > MAX_FIX_TOTAL_MS) {
      throw new Error(lastError);
    }
    if (stagnationCount >= MAX_FIX_STAGNATION) {
      throw new Error(lastError);
    }

    // Local structural cleanup before asking the model.
    const normalized = sanitizeMermaidByType(current, settings.diagramType);
    if (normalized.trim() !== current.trim()) {
      const normalizedError = await tryValidateForSelectedType(normalized);
      if (!normalizedError) return normalized;
      current = normalized;
    }

    const next = await tryFixMermaid(current, parseError);
    if (!next) {
      stagnationCount += 1;
      await wait(FIX_RETRY_BACKOFF_MS * Math.min(stagnationCount, 6));
      continue;
    }

    const trimmedNext = next.trim();
    if (!trimmedNext || trimmedNext === current.trim()) {
      stagnationCount += 1;
      await wait(FIX_RETRY_BACKOFF_MS * Math.min(stagnationCount, 6));
      continue;
    }

    stagnationCount = 0;
    current = sanitizeMermaidByType(next, settings.diagramType);
  }
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

let saveTimer: number | null = null;
watch(
  [settings, sessions, activeSessionId],
  () => {
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const settingsForStorage = settings.rememberCredentials
        ? { ...settings }
        : { ...settings, apiKey: "", baseUrl: settings.provider === "custom" ? "" : settings.baseUrl };
      saveState({
        version: 3,
        settings: settingsForStorage,
        sessions: sessions.value,
        activeSessionId: activeSessionId.value
      });
    }, 250);
  },
  { deep: true }
);
</script>

<template>
  <div class="flex h-full flex-col">
    <HeaderBar
      :settings="settings"
      @update:settings="(v) => Object.assign(settings, v)"
      @open-settings="settingsOpen = true"
      @toggle-sidebar="sidebarOpen = !sidebarOpen"
    />

    <div class="flex h-[calc(100%-3.5rem)]">
      <ChatSidebar
        :open="sidebarOpen"
        :sessions="sessions"
        :active-session-id="activeSessionId"
        :language="settings.language"
        @new-chat="startNewChat"
        @select="selectSession"
        @delete="deleteSession"
      />
      <div class="grid flex-1 grid-cols-12 gap-0">
        <div class="col-span-3 border-r border-slate-800">
          <ChatPane
            :messages="messages"
            :is-sending="isSending"
            :is-building="isBuilding"
            :can-build="messages.length > 0"
            :language="settings.language"
            @send="sendUserMessage"
            @build="buildDiagram"
          />
        </div>
        <div class="col-span-5 border-r border-slate-800">
          <MermaidEditor v-model="mermaidDraft" :language="settings.language" :error="mermaidError" />
        </div>
        <div class="col-span-4">
          <MermaidPreview :code="mermaidCode" :theme="settings.theme" :language="settings.language" />
        </div>
      </div>
    </div>

    <SettingsModal
      v-model="settingsOpen"
      :settings="settings"
      :open-router-models="filteredOpenRouterModels"
      :models-loading="modelsLoading"
      :proxy-status="proxyStatus"
      :proxy-error="proxyError"
      :custom-models="customModels"
      :custom-models-loading="customModelsLoading"
      :custom-models-error="customModelsError"
      @update:settings="(v) => Object.assign(settings, v)"
      @refresh-models="refreshModels"
      @check-proxy="checkProxy"
      @refresh-custom-models="refreshCustomModels"
    />
  </div>
</template>
