<script setup lang="ts">
import { computed, ref } from "vue";
import Prism from "prismjs";
import { t } from "@/lib/i18n";

const code = defineModel<string>({ required: true });
const props = defineProps<{ language: "ru" | "en" | "uk" }>();
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const preRef = ref<HTMLPreElement | null>(null);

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

const highlighted = computed(() =>
  Prism.highlight(code.value, mermaidGrammar, "mermaid")
);

function syncScroll() {
  if (!textareaRef.value || !preRef.value) return;
  preRef.value.scrollTop = textareaRef.value.scrollTop;
  preRef.value.scrollLeft = textareaRef.value.scrollLeft;
}
</script>

<template>
  <section class="flex h-full flex-col">
    <div class="border-b border-slate-800 px-3 py-2 text-xs font-semibold text-slate-300">
      {{ t(props.language, "editor.title") }}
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
  </section>
</template>
