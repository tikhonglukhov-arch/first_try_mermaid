<script setup lang="ts">
import { DIAGRAM_TYPES, type Provider, type Settings } from "@/types";
import { ref } from "vue";
import { t } from "@/lib/i18n";
import { downloadHelpGuide } from "@/lib/helpGuide";

const props = defineProps<{
  settings: Settings;
}>();

const emit = defineEmits<{
  (e: "update:settings", value: Settings): void;
  (e: "toggle-sidebar"): void;
  (e: "open-settings"): void;
}>();

function update(partial: Partial<Settings>) {
  emit("update:settings", { ...props.settings, ...partial });
}

function onProviderChange(provider: Provider) {
  const next: Partial<Settings> = { provider };
  if (provider === "openrouter") {
    next.baseUrl = "https://openrouter.ai/api/v1";
  }
  update(next);
}

const languageMenuOpen = ref(false);

function setLanguage(language: Settings["language"]) {
  update({ language });
  languageMenuOpen.value = false;
}

function onHelpClick() {
  downloadHelpGuide(props.settings.language);
}
</script>

<template>
  <header class="relative z-40 flex h-14 items-center gap-3 border-b border-slate-800 bg-slate-950/60 px-4 backdrop-blur">
      <button
        class="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm text-slate-200 hover:bg-slate-800"
        @click="emit('toggle-sidebar')"
        :title="t(props.settings.language, 'header.toggleHistory')"
      >
        ☰
      </button>
    <div class="flex items-center gap-2">
      <label class="text-xs text-slate-400">{{ t(props.settings.language, "header.provider") }}</label>
      <select
        class="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm outline-none focus:border-slate-600"
        :value="props.settings.provider"
        @change="onProviderChange(($event.target as HTMLSelectElement).value as Provider)"
      >
        <option value="openrouter">OpenRouter</option>
        <option value="custom">Custom (Cliproxyapi)</option>
      </select>
    </div>

    <div class="flex flex-1 items-center justify-center gap-3">
      <div class="flex items-center gap-2">
        <label class="text-xs text-slate-400">{{ t(props.settings.language, "header.diagram") }}</label>
        <select
          class="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm outline-none focus:border-slate-600"
          :value="props.settings.diagramType"
          @change="update({ diagramType: ($event.target as HTMLSelectElement).value as any })"
        >
          <option v-for="t in DIAGRAM_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
    </div>

    <div class="relative flex items-center justify-end gap-2">
      <button
        class="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm text-slate-200 hover:bg-slate-800"
        @click="onHelpClick"
        :title="t(props.settings.language, 'header.help')"
      >
        ?
      </button>
      <button
        class="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm text-slate-200 hover:bg-slate-800"
        @click="languageMenuOpen = !languageMenuOpen"
        :title="t(props.settings.language, 'header.language')"
      >
        🌐
      </button>
      <div
        v-if="languageMenuOpen"
        class="fixed right-6 top-14 z-[9999] w-32 rounded-lg border border-slate-800 bg-slate-950 text-xs shadow-lg"
      >
        <button
          class="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-900"
          @click="setLanguage('ru')"
        >
          Русский
          <span v-if="props.settings.language === 'ru'">✓</span>
        </button>
        <button
          class="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-900"
          @click="setLanguage('en')"
        >
          English
          <span v-if="props.settings.language === 'en'">✓</span>
        </button>
        <button
          class="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-900"
          @click="setLanguage('uk')"
        >
          Українська
          <span v-if="props.settings.language === 'uk'">✓</span>
        </button>
      </div>
      <button
        class="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
        @click="emit('open-settings')"
      >
        {{ t(props.settings.language, "header.settings") }}
      </button>
    </div>
  </header>
</template>
