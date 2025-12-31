<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import HeaderBar from "@/components/HeaderBar.vue";
import ChatPane from "@/components/ChatPane.vue";
import ChatSidebar from "@/components/ChatSidebar.vue";
import MermaidEditor from "@/components/MermaidEditor.vue";
import MermaidPreview from "@/components/MermaidPreview.vue";
import SettingsModal from "@/components/SettingsModal.vue";
import type { ChatMessage, ChatSession, OpenRouterModel, Settings } from "@/types";
import { buildClarifyPrompt, buildDiagramPrompt } from "@/lib/systemPrompt";
import { t } from "@/lib/i18n";
import {
  checkOpenAIConnection,
  createChatCompletion,
  fetchOpenAIModels,
  fetchOpenRouterModels,
  type OpenAIMessage
} from "@/lib/openaiClient";
import { extractMermaidBlock } from "@/lib/parseMermaid";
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
  language: "ru"
};

const persisted = loadState();

const settings = reactive<Settings>({ ...defaults, ...(persisted?.settings ?? {}) });
const defaultMermaidCode =
  "flowchart TD\n  A[Describe your system] --> B{AI asks clarifying questions}\n  B -->|Enough info| C[Mermaid code]\n  B -->|Not enough| A";

function defaultChatTitle() {
  return t(settings.language, "sidebar.newChat");
}

const initialSession: ChatSession = {
  id: nowId(),
  title: defaultChatTitle(),
  messages: persisted && "messages" in persisted ? persisted.messages : [],
  mermaidCode: persisted && "mermaidCode" in persisted ? persisted.mermaidCode : defaultMermaidCode,
  createdAt: Date.now(),
  updatedAt: Date.now()
};

const loadedSessions =
  persisted && "sessions" in persisted ? persisted.sessions : [initialSession];
const sessions = ref<ChatSession[]>(loadedSessions.length ? loadedSessions : [initialSession]);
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
    if (extracted) mermaidCode.value = extracted;
    autoTitleSessionFromReply(reply);
  } finally {
    isBuilding.value = false;
  }
}

let saveTimer: number | null = null;
watch(
  [settings, sessions, activeSessionId],
  () => {
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      saveState({
        version: 2,
        settings: { ...settings },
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
          <MermaidEditor v-model="mermaidCode" :language="settings.language" />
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
