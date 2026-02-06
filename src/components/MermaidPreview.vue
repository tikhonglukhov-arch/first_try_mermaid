<script setup lang="ts">
import mermaid from "mermaid";
import { computed, onMounted, ref, watch } from "vue";
import { t } from "@/lib/i18n";

const props = defineProps<{
  code: string;
  theme: "dark" | "light";
  language: "ru" | "en" | "uk";
}>();

const containerRef = ref<HTMLDivElement | null>(null);
const error = ref<string | null>(null);
const svgMarkup = ref<string>("");

const view = ref({ scale: 1, x: 0, y: 0 });
const transform = computed(() => `translate(${view.value.x}px, ${view.value.y}px) scale(${view.value.scale})`);

let isPanning = false;
let panStart: { x: number; y: number; viewX: number; viewY: number } | null = null;

onMounted(() => {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: props.theme === "light" ? "neutral" : "dark"
  });
  render();
});

watch(
  () => [props.code, props.theme],
  () => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: props.theme === "light" ? "neutral" : "dark"
    });
    render();
  }
);

async function render() {
  const code = props.code.trim();
  if (!code) {
    error.value = null;
    svgMarkup.value = "";
    return;
  }

  try {
    error.value = null;
    const id = `m_${Math.random().toString(36).slice(2)}`;
    const { svg } = await mermaid.render(id, code);
    svgMarkup.value = svg;
  } catch (e: any) {
    svgMarkup.value = "";
    error.value = e?.message ? String(e.message) : "Failed to render Mermaid diagram";
  }
}

function resetView() {
  view.value = { scale: 1, x: 0, y: 0 };
}

function downloadSvg() {
  if (!svgMarkup.value) return;
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup.value, "image/svg+xml");
  const svg = doc.querySelector("svg");
  if (svg) {
    const viewBox = svg.getAttribute("viewBox");
    if (viewBox) {
      const parts = viewBox.split(/\s+/).map((n) => Number(n));
      if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
        svg.setAttribute("width", String(parts[2]));
        svg.setAttribute("height", String(parts[3]));
        const bg = doc.createElementNS("http://www.w3.org/2000/svg", "rect");
        bg.setAttribute("x", String(parts[0]));
        bg.setAttribute("y", String(parts[1]));
        bg.setAttribute("width", String(parts[2]));
        bg.setAttribute("height", String(parts[3]));
        bg.setAttribute("fill", "#ffffff");
        svg.insertBefore(bg, svg.firstChild);
      }
    }
    const style = doc.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = `
      text { fill: #111827 !important; }
      .edgePath path, .flowchart-link, line, path, polyline, polygon { stroke: #111827 !important; }
      .node rect, .node circle, .node ellipse, .node polygon, .node path { fill: #ffffff !important; stroke: #111827 !important; }
      .label, .nodeLabel, .edgeLabel { color: #111827 !important; fill: #111827 !important; }
    `;
    svg.insertBefore(style, svg.firstChild);
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  }
  const serialized = new XMLSerializer().serializeToString(doc);
  const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "diagram.svg";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function onWheel(e: WheelEvent) {
  if (!containerRef.value) return;
  e.preventDefault();
  const delta = -e.deltaY;
  const factor = delta > 0 ? 1.08 : 0.92;
  const nextScale = clamp(view.value.scale * factor, 0.2, 5);

  const rect = containerRef.value.getBoundingClientRect();
  const cx = e.clientX - rect.left;
  const cy = e.clientY - rect.top;

  const { x, y, scale } = view.value;
  const worldX = (cx - x) / scale;
  const worldY = (cy - y) / scale;

  const nextX = cx - worldX * nextScale;
  const nextY = cy - worldY * nextScale;
  view.value = { scale: nextScale, x: nextX, y: nextY };
}

function onPointerDown(e: PointerEvent) {
  if (!containerRef.value) return;
  if (e.button !== 0) return;
  isPanning = true;
  containerRef.value.setPointerCapture(e.pointerId);
  panStart = { x: e.clientX, y: e.clientY, viewX: view.value.x, viewY: view.value.y };
}

function onPointerMove(e: PointerEvent) {
  if (!isPanning || !panStart) return;
  view.value = {
    ...view.value,
    x: panStart.viewX + (e.clientX - panStart.x),
    y: panStart.viewY + (e.clientY - panStart.y)
  };
}

function onPointerUp() {
  isPanning = false;
  panStart = null;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
</script>

<template>
  <section class="flex h-full flex-col">
    <div class="flex items-center justify-between border-b border-slate-800 px-3 py-2">
      <div class="text-xs font-semibold text-slate-300">{{ t(props.language, "preview.title") }}</div>
      <div class="flex items-center gap-2">
        <button
          class="rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          :disabled="!svgMarkup"
          @click="downloadSvg"
        >
          {{ t(props.language, "preview.download") }}
        </button>
        <button
          class="rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
          @click="resetView"
        >
          {{ t(props.language, "preview.reset") }}
        </button>
      </div>
    </div>

    <div
      ref="containerRef"
      class="relative flex-1 overflow-hidden bg-slate-950"
      @wheel.prevent="onWheel"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @pointerleave="onPointerUp"
    >
      <div v-if="error" class="absolute inset-0 overflow-auto p-3 text-sm text-rose-300">
        <div class="mb-2 font-semibold">{{ t(props.language, "preview.error") }}</div>
        <pre class="whitespace-pre-wrap rounded-lg border border-rose-900/40 bg-rose-950/30 p-3 text-xs">{{ error }}</pre>
      </div>

      <div v-else-if="!svgMarkup" class="absolute inset-0 flex items-center justify-center text-sm text-slate-600">
        {{ t(props.language, "preview.empty") }}
      </div>

      <div v-else class="absolute inset-0">
        <div class="absolute inset-0 cursor-grab active:cursor-grabbing">
          <div
            class="absolute left-0 top-0 origin-top-left"
            :style="{ transform }"
          >
            <div class="select-none p-4" v-html="svgMarkup"></div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
