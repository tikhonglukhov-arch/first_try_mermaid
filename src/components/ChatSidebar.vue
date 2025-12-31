<script setup lang="ts">
import type { ChatSession } from "@/types";
import { t } from "@/lib/i18n";

const props = defineProps<{
  open: boolean;
  sessions: ChatSession[];
  activeSessionId: string;
  language: "ru" | "en" | "uk";
}>();

const emit = defineEmits<{
  (e: "new-chat"): void;
  (e: "select", id: string): void;
  (e: "delete", id: string): void;
}>();

function formatDate(ts: number) {
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
</script>

<template>
  <aside
    class="overflow-hidden bg-slate-950"
    :class="props.open ? 'w-64 border-r border-slate-800' : 'w-0 border-0'"
  >
    <div v-if="props.open" class="flex h-full flex-col">
      <div class="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <div class="text-xs font-semibold text-slate-300">{{ t(props.language, "sidebar.chats") }}</div>
        <button
          class="rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
          @click="emit('new-chat')"
        >
          {{ t(props.language, "sidebar.newChat") }}
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-2">
        <div
          v-for="s in props.sessions"
          :key="s.id"
          class="group mb-2 w-full rounded-lg border px-2 py-2 text-left text-xs transition"
          :class="
            s.id === props.activeSessionId
              ? 'border-slate-600 bg-slate-900 text-slate-100'
              : 'border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-900/60'
          "
        >
          <div class="flex items-center justify-between">
            <button class="truncate font-semibold" @click="emit('select', s.id)">
              {{ s.title || "New chat" }}
            </button>
            <button
              class="rounded px-1 text-[10px] text-slate-500 opacity-0 hover:text-rose-300 group-hover:opacity-100"
              @click.stop="emit('delete', s.id)"
            >
              {{ t(props.language, "sidebar.delete") }}
            </button>
          </div>
          <div class="mt-1 flex items-center justify-between text-[10px] text-slate-500">
            <span>{{ s.messages.length }} {{ t(props.language, "sidebar.messages") }}</span>
            <span>{{ formatDate(s.updatedAt) }}</span>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>
