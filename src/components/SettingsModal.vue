<script setup lang="ts">
import type { OpenRouterModel, Settings } from "@/types";
import { t } from "@/lib/i18n";

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  settings: Settings;
  openRouterModels: OpenRouterModel[];
  modelsLoading: boolean;
  proxyStatus: "idle" | "checking" | "connected" | "failed";
  proxyError: string;
  customModels: string[];
  customModelsLoading: boolean;
  customModelsError: string;
}>();

const emit = defineEmits<{
  (e: "update:settings", value: Settings): void;
  (e: "refresh-models"): void;
  (e: "check-proxy"): void;
  (e: "refresh-custom-models"): void;
}>();

function update(partial: Partial<Settings>) {
  emit("update:settings", { ...props.settings, ...partial });
}
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-50">
    <div class="absolute inset-0 bg-black/60" @click="open = false"></div>
    <div class="absolute left-1/2 top-16 w-[min(680px,calc(100%-2rem))] -translate-x-1/2">
      <div class="rounded-xl border border-slate-800 bg-slate-950 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div class="text-sm font-semibold">{{ t(props.settings.language, "settings.title") }}</div>
          <button
            class="rounded-md px-2 py-1 text-sm text-slate-300 hover:bg-slate-900 hover:text-white"
            @click="open = false"
          >
            {{ t(props.settings.language, "settings.close") }}
          </button>
        </div>

        <div class="grid gap-4 p-4">
          <div class="grid gap-2">
            <label class="text-xs text-slate-400">{{ t(props.settings.language, "settings.theme") }}</label>
            <select
              class="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm outline-none focus:border-slate-600"
              :value="props.settings.theme"
              @change="update({ theme: ($event.target as HTMLSelectElement).value as Settings['theme'] })"
            >
              <option value="dark">{{ t(props.settings.language, "settings.theme.dark") }}</option>
              <option value="light">{{ t(props.settings.language, "settings.theme.light") }}</option>
            </select>
          </div>

          <div class="grid gap-2">
            <label class="text-xs text-slate-400">{{ t(props.settings.language, "settings.model") }}</label>
            <template v-if="props.settings.provider === 'openrouter'">
              <div class="flex items-center gap-2 text-xs text-slate-400">
                <label class="flex items-center gap-2">
                  <input
                    type="checkbox"
                    class="h-3 w-3 rounded border-slate-600 bg-slate-900 text-slate-200"
                    :checked="props.settings.openrouterFreeOnly"
                    @change="
                      update({
                        openrouterFreeOnly: ($event.target as HTMLInputElement).checked
                      })
                    "
                  />
                  {{ t(props.settings.language, "settings.freeOnly") }}
                </label>
              </div>
              <div class="flex items-center gap-2">
                <select
                  class="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm outline-none focus:border-slate-600"
                  :value="props.settings.openrouterModel"
                  @change="update({ openrouterModel: ($event.target as HTMLSelectElement).value })"
                >
                  <option v-if="props.openRouterModels.length === 0" value="">
                    {{
                      props.settings.openrouterFreeOnly
                        ? t(props.settings.language, "settings.noFreeModels")
                        : t(props.settings.language, "settings.noModels")
                    }}
                  </option>
                  <option v-for="m in props.openRouterModels" :key="m.id" :value="m.id">
                    {{ m.id }}
                  </option>
                </select>
                <button
                  class="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                  :disabled="props.modelsLoading"
                  @click="emit('refresh-models')"
                  title="Refresh models"
                >
                  {{ props.modelsLoading ? t(props.settings.language, "settings.loading") : t(props.settings.language, "settings.refresh") }}
                </button>
              </div>
            </template>
            <template v-else>
              <div class="flex items-center gap-2">
                <select
                  class="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm outline-none focus:border-slate-600"
                  :value="props.settings.customModel"
                  @change="update({ customModel: ($event.target as HTMLSelectElement).value })"
                >
                  <option v-if="props.customModels.length === 0" value="">
                    {{ t(props.settings.language, "settings.noModels") }}
                  </option>
                  <option v-for="m in props.customModels" :key="m" :value="m">
                    {{ m }}
                  </option>
                </select>
                <button
                  class="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                  :disabled="props.customModelsLoading"
                  @click="emit('refresh-custom-models')"
                  title="Refresh models"
                >
                  {{ props.customModelsLoading ? t(props.settings.language, "settings.loading") : t(props.settings.language, "settings.refresh") }}
                </button>
              </div>
              <div v-if="props.customModelsError" class="text-xs text-rose-300">
                {{ props.customModelsError }}
              </div>
            </template>
          </div>

          <div class="grid gap-2">
            <label class="text-xs text-slate-400">
              {{
                props.settings.provider === "custom"
                  ? t(props.settings.language, "settings.cliproxyKey")
                  : t(props.settings.language, "settings.apiKey")
              }}
            </label>
            <input
              class="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm outline-none ring-0 placeholder:text-slate-600 focus:border-slate-600"
              :value="props.settings.apiKey"
              :placeholder="
                props.settings.provider === 'custom'
                  ? t(props.settings.language, 'settings.placeholder.customKey')
                  : t(props.settings.language, 'settings.placeholder.openrouterKey')
              "
              @input="update({ apiKey: ($event.target as HTMLInputElement).value })"
            />
          </div>

          <div class="grid gap-2">
            <label class="text-xs text-slate-400">
              {{
                props.settings.provider === "custom"
                  ? t(props.settings.language, "settings.baseUrl.custom")
                  : t(props.settings.language, "settings.baseUrl.openrouter")
              }}
            </label>
            <template v-if="props.settings.provider === 'custom'">
              <input
                class="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm outline-none ring-0 placeholder:text-slate-600 focus:border-slate-600"
                :value="props.settings.baseUrl"
                :placeholder="t(props.settings.language, 'settings.placeholder.customUrl')"
                @input="update({ baseUrl: ($event.target as HTMLInputElement).value })"
              />
              <div class="flex items-center justify-between text-xs text-slate-500">
                <div class="flex items-center gap-2">
                  <span
                    class="h-2 w-2 rounded-full"
                    :class="
                      props.proxyStatus === 'connected'
                        ? 'bg-emerald-400'
                        : props.proxyStatus === 'failed'
                          ? 'bg-rose-400'
                          : props.proxyStatus === 'checking'
                            ? 'bg-amber-400'
                            : 'bg-slate-500'
                    "
                  ></span>
                  <span>
                    {{
                      props.proxyStatus === "connected"
                        ? t(props.settings.language, "settings.proxy.connected")
                        : props.proxyStatus === "failed"
                          ? t(props.settings.language, "settings.proxy.failed")
                          : props.proxyStatus === "checking"
                            ? t(props.settings.language, "settings.proxy.checking")
                            : t(props.settings.language, "settings.proxy.idle")
                    }}
                  </span>
                </div>
                <button
                  class="rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                  :disabled="props.proxyStatus === 'checking'"
                  @click="emit('check-proxy')"
                >
                  {{ t(props.settings.language, "settings.proxy.check") }}
                </button>
              </div>
              <label class="mt-2 flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  class="h-3 w-3 rounded border-slate-600 bg-slate-900 text-slate-200"
                  :checked="props.settings.rememberCredentials"
                  @change="
                    update({
                      rememberCredentials: ($event.target as HTMLInputElement).checked
                    })
                  "
                />
                {{ t(props.settings.language, "settings.rememberCredentials") }}
              </label>
              <div v-if="props.proxyError" class="text-xs text-rose-300">
                {{ props.proxyError }}
              </div>
            </template>
            <template v-else>
              <input
                class="w-full cursor-not-allowed rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-400 outline-none"
                value="https://openrouter.ai/api/v1"
                readonly
              />
              <div class="text-xs text-slate-500">{{ t(props.settings.language, "settings.baseUrl.fixed") }}</div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
