<script setup lang="ts">
import { ref, watch } from 'vue'
import { Check, X, RotateCw, Terminal, Network, Key, CheckCircle2, AlertCircle } from 'lucide-vue-next'
import {
  DEFAULT_NINE_ROUTER_URL,
  REASONING_EFFORT_OPTIONS,
  type AiCliProviderId,
  type ReasoningEffort
} from '../types/aiProvider'
import { useAiProviders } from '../composables/useAiProviders'

const props = defineProps<{
  show: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const ai = useAiProviders()

const draftEffort = ref<ReasoningEffort>(ai.reasoningEffort.value)
const draftCliId = ref<AiCliProviderId>(ai.cliProviderId.value)
const draftCliModel = ref<string>(ai.cliModel.value)
const draftNineRouterUrl = ref<string>(ai.nineRouterUrl.value)
const draftNineRouterApiKey = ref<string>(ai.nineRouterApiKey.value)
const testStatus = ref<{ loading: boolean; ok?: boolean; message?: string } | null>(null)

watch(
  () => props.show,
  (open) => {
    if (open) {
      draftEffort.value = ai.reasoningEffort.value
      draftCliId.value = ai.cliProviderId.value
      draftCliModel.value = ai.cliModel.value
      draftNineRouterUrl.value = ai.nineRouterUrl.value
      draftNineRouterApiKey.value = ai.nineRouterApiKey.value
      testStatus.value = null
      void ai.detectCliProviders({
        nineRouterUrl: draftNineRouterUrl.value,
        nineRouterApiKey: draftNineRouterApiKey.value
      })
    }
  }
)

watch(draftCliId, (id) => {
  testStatus.value = null
  void ai.fetchCliModels(id, {
    nineRouterUrl: draftNineRouterUrl.value,
    nineRouterApiKey: draftNineRouterApiKey.value
  })
})

function selectProvider(id: AiCliProviderId): void {
  if (draftCliId.value !== id) {
    draftCliId.value = id
    draftCliModel.value = ''
  }
}

async function handleTestNineRouter(): Promise<void> {
  testStatus.value = { loading: true }
  try {
    const res = await ai.testNineRouterConnection({
      nineRouterUrl: draftNineRouterUrl.value,
      nineRouterApiKey: draftNineRouterApiKey.value
    })
    if (res.ok) {
      const count = res.modelCount ?? 0
      testStatus.value = {
        loading: false,
        ok: true,
        message: `Connected (${count} model${count === 1 ? '' : 's'})`
      }
    } else {
      testStatus.value = {
        loading: false,
        ok: false,
        message: res.error || 'Connection failed'
      }
    }
  } catch (err) {
    testStatus.value = {
      loading: false,
      ok: false,
      message: err instanceof Error ? err.message : String(err)
    }
  }
}

function handleRefreshModels(): void {
  void ai.fetchCliModels(draftCliId.value, {
    nineRouterUrl: draftNineRouterUrl.value,
    nineRouterApiKey: draftNineRouterApiKey.value
  })
}

function handleSave(): void {
  ai.applyConfig({
    cliProviderId: draftCliId.value,
    cliModel: draftCliModel.value.trim(),
    effort: draftEffort.value,
    nineRouterUrl: draftNineRouterUrl.value.trim() || DEFAULT_NINE_ROUTER_URL,
    nineRouterApiKey: draftNineRouterApiKey.value.trim()
  })
  emit('close')
}
</script>

<template>
  <div
    v-if="props.show"
    class="absolute inset-0 z-50 bg-[#121418]/95 backdrop-blur-sm p-3.5 flex flex-col justify-between overflow-y-auto"
  >
    <div class="space-y-3">
      <div class="flex items-center justify-between pb-2 border-b border-[#24272E]">
        <div class="flex items-center space-x-2">
          <Terminal class="w-4 h-4 text-purple-400" />
          <span class="text-xs font-bold text-slate-100">AI Providers &amp; 9Router</span>
        </div>
        <button
          type="button"
          class="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700/50 rounded-lg transition-colors cursor-pointer"
          @click="emit('close')"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <div class="space-y-2.5 text-xs">
        <div class="flex items-center justify-between text-[11px] text-slate-400">
          <span>Select a provider (9Router or local CLI):</span>
          <button
            type="button"
            class="text-sky-400 hover:text-sky-300 flex items-center space-x-1 cursor-pointer transition-colors"
            :disabled="ai.isDetectingClis.value"
            @click="ai.detectCliProviders({ nineRouterUrl: draftNineRouterUrl, nineRouterApiKey: draftNineRouterApiKey })"
          >
            <RotateCw class="w-3 h-3" :class="{ 'animate-spin': ai.isDetectingClis.value }" />
            <span>Scan</span>
          </button>
        </div>

        <div class="space-y-1.5">
          <div
            v-for="cli in ai.detectedClis.value"
            :key="cli.id"
            class="p-2.5 rounded-lg border transition-colors cursor-pointer"
            :class="
              draftCliId === cli.id
                ? 'bg-blue-600/15 border-blue-500 text-slate-100'
                : 'bg-[#181B22] border-[#282F3E] text-slate-300 hover:border-[#3A4357]'
            "
            @click="selectProvider(cli.id)"
          >
            <div class="flex items-center justify-between">
              <div class="flex items-center space-x-1.5 font-semibold">
                <Network v-if="cli.id === '9router'" class="w-3.5 h-3.5 text-emerald-400" />
                <Terminal v-else class="w-3.5 h-3.5 text-purple-400" />
                <span>{{ cli.name }}</span>
              </div>
              <span
                class="px-1.5 py-0.5 rounded text-[9px] font-bold"
                :class="cli.installed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-500'"
              >
                {{ cli.id === '9router' ? (cli.installed ? 'Online' : 'Offline') : cli.installed ? 'Detected' : 'Not Installed' }}
              </span>
            </div>
            <p class="text-[10px] text-slate-400 mt-0.5">{{ cli.description }}</p>
            <p v-if="cli.binaryPath" class="text-[9px] font-mono text-slate-500 mt-0.5 truncate">
              {{ cli.binaryPath }}
            </p>
          </div>
        </div>

        <div
          v-if="draftCliId === '9router'"
          class="p-2.5 rounded-lg bg-[#161920] border border-[#2D3547] space-y-2"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-semibold text-slate-200 flex items-center space-x-1.5">
              <Network class="w-3.5 h-3.5 text-emerald-400" />
              <span>9Router Gateway</span>
            </span>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg border border-[#2D3547] bg-[#252B3A] hover:bg-[#2F374A] text-slate-200 text-[10px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1 cursor-pointer"
              :disabled="testStatus?.loading"
              @click="handleTestNineRouter"
            >
              <RotateCw v-if="testStatus?.loading" class="w-3 h-3 animate-spin" />
              <span>{{ testStatus?.loading ? 'Testing...' : 'Test Connection' }}</span>
            </button>
          </div>

          <div class="space-y-1">
            <label class="block text-[10px] text-slate-400">Base URL</label>
            <input
              v-model="draftNineRouterUrl"
              type="text"
              :placeholder="DEFAULT_NINE_ROUTER_URL"
              class="w-full px-2.5 py-1.5 bg-[#121418] border border-[#2E3340] focus:border-blue-500 rounded-lg text-xs text-slate-100 font-mono focus:outline-none"
            />
          </div>

          <div class="space-y-1">
            <label class="block text-[10px] text-slate-400 flex items-center space-x-1">
              <Key class="w-2.5 h-2.5 text-slate-400" />
              <span>API Key (Optional)</span>
            </label>
            <input
              v-model="draftNineRouterApiKey"
              type="password"
              placeholder="Leave blank if local auth is disabled"
              class="w-full px-2.5 py-1.5 bg-[#121418] border border-[#2E3340] focus:border-blue-500 rounded-lg text-xs text-slate-100 font-mono focus:outline-none"
            />
          </div>

          <div
            v-if="testStatus && !testStatus.loading"
            class="text-[10px] flex items-center space-x-1.5 pt-0.5"
            :class="testStatus.ok ? 'text-emerald-300' : 'text-rose-300'"
          >
            <CheckCircle2 v-if="testStatus.ok" class="w-3.5 h-3.5 shrink-0" />
            <AlertCircle v-else class="w-3.5 h-3.5 shrink-0" />
            <span class="truncate">{{ testStatus.message }}</span>
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label class="block text-[10px] font-medium text-slate-400">
              Model Selection
            </label>
            <button
              type="button"
              class="text-[10px] text-sky-400 hover:text-sky-300 flex items-center space-x-1 cursor-pointer transition-colors"
              :disabled="ai.isLoadingModels.value"
              @click="handleRefreshModels"
            >
              <RotateCw class="w-2.5 h-2.5" :class="{ 'animate-spin': ai.isLoadingModels.value }" />
              <span>Refresh</span>
            </button>
          </div>
          <select
            v-model="draftCliModel"
            class="w-full px-2.5 py-1.5 bg-[#14161B] border border-[#2E3340] focus:border-blue-500 rounded-lg text-xs text-slate-100 focus:outline-none"
          >
            <option value="">
              {{ draftCliId === '9router' ? 'Default (combos)' : 'CLI Default (Auto)' }}
            </option>
            <option v-for="m in ai.availableModels.value" :key="m.id" :value="m.id">
              {{ m.label !== m.id ? m.label : m.id }}
            </option>
          </select>
          <input
            v-model="draftCliModel"
            type="text"
            placeholder="Or enter custom model ID (optional)"
            class="w-full px-2.5 py-1.5 bg-[#14161B] border border-[#2E3340] focus:border-blue-500 rounded-lg text-xs text-slate-100 font-mono focus:outline-none"
          />
        </div>
      </div>

      <div class="space-y-1.5 pt-1">
        <div class="flex items-center justify-between text-[11px] font-medium text-slate-300">
          <span>Reasoning Effort</span>
          <span class="text-[10px] text-purple-400 font-mono">
            {{ REASONING_EFFORT_OPTIONS.find((o) => o.id === draftEffort)?.label || draftEffort }}
          </span>
        </div>
        <div class="grid grid-cols-5 gap-1">
          <button
            v-for="opt in REASONING_EFFORT_OPTIONS"
            :key="opt.id"
            type="button"
            class="py-1.5 px-1 rounded-lg border text-[11px] text-center transition-colors cursor-pointer truncate"
            :title="opt.description"
            :class="
              draftEffort === opt.id
                ? 'bg-purple-600/25 border-purple-500 text-purple-200 font-semibold'
                : 'bg-[#15171C] border-[#2E3340] text-slate-400 hover:bg-[#1C2027]'
            "
            @click="draftEffort = opt.id"
          >
            {{ opt.shortLabel }}
          </button>
        </div>
      </div>
    </div>

    <div class="pt-3 mt-3 border-t border-[#24272E] flex items-center justify-end space-x-2 shrink-0">
      <button
        type="button"
        class="px-3.5 py-1.5 rounded-lg border border-[#2D3547] bg-[#252B3A] hover:bg-[#2F374A] text-slate-300 hover:text-white text-xs font-medium transition-colors flex items-center space-x-1.5 cursor-pointer"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer"
        @click="handleSave"
      >
        <Check class="w-3.5 h-3.5" />
        <span>Save Provider</span>
      </button>
    </div>
  </div>
</template>
