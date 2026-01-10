<script setup lang="ts">
import { computed, ref } from "vue";
import Prism from "prismjs";
import { t } from "@/lib/i18n";

const code = defineModel<string>({ required: true });
const props = defineProps<{ language: "ru" | "en" | "uk"; error: string }>();
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const preRef = ref<HTMLPreElement | null>(null);
const copied = ref(false);

const mermaidGrammar =
  Prism.languages.mermaid ??
  Prism.languages.extend("markup", {
    comment: /%%.*$/m,
    keyword:
      /\b(flowchart|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|journey|mindmap|graph|subgraph|end|direction)\b/,
    operator: /-->|==>|-.->|--|==|---|\.\.\./,
    punctuation: /[\[\]\(\)\{\}<>]/,
    string: /"[^"\n]*"|'[^'\n]*'/
  });

const highlighted = computed(() => Prism.highlight(code.value, mermaidGrammar, "mermaid"));

function syncScroll() {
  if (!textareaRef.value || !preRef.value) return;
  preRef.value.scrollTop = textareaRef.value.scrollTop;
  preRef.value.scrollLeft = textareaRef.value.scrollLeft;
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(code.value);
    copied.value = true;
    window.setTimeout(() => {
      copied.value = false;
    }, 1200);
  } catch {
    copied.value = false;
  }
}
</script>

<template>
  <section class="flex h-full flex-col">
    <div class="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-xs font-semibold text-slate-300">
      <span>{{ t(props.language, "editor.title") }}</span>
      <button
        class="rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
        @click="copyCode"
      >
        {{ copied ? t(props.language, "editor.copied") : t(props.language, "editor.copy") }}
      </button>
    </div>
    <div class="relative flex-1 bg-slate-950">
      <pre
        ref="preRef"
        class="editor-highlight"
        aria-hidden="true"
        v-html="highlighted"
      ></pre>
      <textarea
        ref="textareaRef"
        v-model="code"
        spellcheck="false"
        class="editor-input"
        @scroll="syncScroll"
      ></textarea>
    </div>
    <div v-if="props.error" class="border-t border-rose-900/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
      {{ t(props.language, "editor.invalid") }}{{ props.error }}
    </div>
  </section>
</template>
