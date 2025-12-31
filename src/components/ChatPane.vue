<script setup lang="ts">
import MarkdownIt from "markdown-it";
import { computed, ref } from "vue";
import type { ChatMessage } from "@/types";
import { t } from "@/lib/i18n";

const props = defineProps<{
  messages: ChatMessage[];
  isSending: boolean;
  isBuilding: boolean;
  canBuild: boolean;
  language: "ru" | "en" | "uk";
}>();

const emit = defineEmits<{
  (e: "send", value: string): void;
  (e: "build", value: string): void;
}>();

const input = ref("");

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true
});

const canSend = computed(
  () => input.value.trim().length > 0 && !props.isSending && !props.isBuilding
);
const canBuild = computed(() => props.canBuild && !props.isSending && !props.isBuilding);

function send() {
  if (!canSend.value) return;
  const value = input.value.trim();
  input.value = "";
  emit("send", value);
}

function build() {
  if (!canBuild.value) return;
  emit("build", "");
}

function render(content: string) {
  return md.render(content);
}
</script>

<template>
  <section class="relative h-full overflow-hidden">
    <div class="border-b border-slate-800 px-3 py-2 text-xs font-semibold text-slate-300">
      {{ t(props.language, "chat.title") }}
    </div>
    <div class="absolute inset-0 top-8 overflow-y-auto p-3 pb-28">
      <div v-if="props.messages.length === 0" class="text-sm text-slate-500">
        {{ t(props.language, "chat.empty") }}
      </div>
      <div v-for="m in props.messages" :key="m.id" class="mb-3">
        <div class="mb-1 text-[11px] uppercase tracking-wide text-slate-500">
          {{ t(props.language, `chat.role.${m.role}`) }}
        </div>
        <div
          class="md max-w-none rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
          :class="m.role === 'user' ? 'border-slate-700 bg-slate-900/40' : ''"
          v-html="render(m.content)"
        ></div>
      </div>
    </div>
    <div class="absolute bottom-0 left-0 right-0 border-t border-slate-800 bg-slate-950/90 p-3 backdrop-blur">
      <div class="flex gap-2">
        <textarea
          v-model="input"
          class="h-20 flex-1 resize-none rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-slate-600"
          :placeholder="t(props.language, 'chat.placeholder')"
          @keydown.enter.exact.prevent="send"
          @keydown.enter.shift.exact.stop
        ></textarea>
        <div class="flex h-20 w-28 flex-col gap-2">
          <button
            class="flex-1 rounded-lg border border-slate-700 bg-white text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
            :disabled="!canSend"
            @click="send"
          >
            {{ props.isSending ? "..." : t(props.language, "chat.send") }}
          </button>
          <button
            class="flex-1 rounded-lg border border-sky-500/60 bg-sky-500 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
            :disabled="!canBuild"
            @click="build"
          >
            {{ props.isBuilding ? "..." : t(props.language, "chat.build") }}
          </button>
        </div>
      </div>
      <div class="mt-2 text-[11px] text-slate-500">{{ t(props.language, "chat.hint") }}</div>
    </div>
  </section>
</template>
