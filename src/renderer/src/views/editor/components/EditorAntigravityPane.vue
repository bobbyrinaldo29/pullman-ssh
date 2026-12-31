<script setup lang="ts">
import { ref, nextTick, watch, onMounted } from 'vue'
import {
  Sparkles,
  Send,
  Trash2,
  FileCode,
  Copy,
  Check,
  ArrowRightToLine,
  RotateCw,
  Bot,
  Settings,
  Gauge,
  Terminal,
  Network
} from 'lucide-vue-next'
import { EditorTab } from '../types'
import { useAntigravityAgent, type ReasoningEffort } from '../composables/useAntigravityAgent'
import { REASONING_EFFORT_OPTIONS } from '../types/aiProvider'
import EditorAiSettingsModal from './EditorAiSettingsModal.vue'

const props = defineProps<{
  activeTab: EditorTab | null
  isConnected: boolean
}>()

const emit = defineEmits<{
  (e: 'insert-code', code: string): void
  (e: 'replace-code', code: string): void
}>()

const chatContainer = ref<HTMLDivElement | null>(null)
const copiedId = ref<string | null>(null)
const showSettings = ref(false)

const {
  messages,
  inputPrompt,
  isGenerating,
  includeFileContext,
  ai,
  handleSendPrompt,
  handleApplyCode,
  clearMessages
} = useAntigravityAgent(props, emit)

onMounted(() => {
  void ai.detectCliProviders()
})

function toggleEffort(): void {
  const order: ReasoningEffort[] = ['low', 'medium', 'high', 'xhigh', 'max']
  const idx = order.indexOf(ai.reasoningEffort.value)
  const next = order[(idx + 1) % order.length]
  ai.setReasoningEffort(next)
}

function getEffortLabel(effort: ReasoningEffort): string {
  return REASONING_EFFORT_OPTIONS.find((o) => o.id === effort)?.label || effort
}

const cancelGenerating = (): void => {
  isGenerating.value = false
}

function scrollToBottom(): void {
  nextTick(() => {
    if (chatContainer.value) chatContainer.value.scrollTop = chatContainer.value.scrollHeight
  })
}

watch(
  () => messages.value.length,
  () => scrollToBottom()
)

function handleKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    void handleSendPrompt()
  }
}

async function copyText(text: string, id: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    copiedId.value = id
    setTimeout(() => {
      copiedId.value = null
    }, 1500)
  } catch {
    // ignore clipboard errors
  }
}
</script>

<template>
  <div class="relative h-full flex flex-col bg-[#181A1F] text-slate-200 overflow-hidden select-none border-r border-[#24272E]">
    <!-- Agent CLI Settings Overlay -->
    <EditorAiSettingsModal :show="showSettings" @close="showSettings = false" />

    <!-- Header -->
    <div class="h-9 px-3 flex items-center justify-between gap-2 border-b border-[#24272E] text-xs font-semibold shrink-0 bg-[#181A1F] min-w-0">
      <div class="flex items-center space-x-1.5 min-w-0 flex-1 overflow-hidden">
        <div class="w-5 h-5 rounded-md bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center text-white shadow-sm shrink-0">
          <Sparkles class="w-3.5 h-3.5" />
        </div>
        <span class="font-bold tracking-wide text-slate-100 text-[11px] uppercase shrink-0">AI</span>

        <!-- Active CLI Status Pill -->
        <button
          type="button"
          class="px-1.5 py-0.5 rounded-lg text-[9px] font-medium flex items-center space-x-1 min-w-0 transition-colors cursor-pointer"
          :class="
            ai.isProviderConfigured.value
              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/15 border border-amber-500/30 text-amber-300'
          "
          :title="ai.isProviderConfigured.value ? `${ai.activeProviderLabel.value} ready` : 'Select an installed Agent CLI'"
          @click="showSettings = true"
        >
          <span
            class="w-1.5 h-1.5 rounded-full shrink-0"
            :class="ai.isProviderConfigured.value ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'"
          ></span>
          <span class="truncate">{{ ai.isProviderConfigured.value ? ai.activeProviderLabel.value : 'No CLI' }}</span>
        </button>
      </div>

      <div class="flex items-center space-x-1 shrink-0">
        <button
          type="button"
          class="px-1.5 py-0.5 rounded-lg text-[9px] font-mono flex items-center space-x-1 bg-[#252A36] hover:bg-[#2F3545] text-purple-300 border border-[#32394C] transition-colors cursor-pointer"
          :title="`Reasoning Effort: ${getEffortLabel(ai.reasoningEffort.value)} (Click to cycle)`"
          @click="toggleEffort"
        >
          <Gauge class="w-2.5 h-2.5 text-purple-400" />
          <span>{{ getEffortLabel(ai.reasoningEffort.value) }}</span>
        </button>
        <button
          type="button"
          class="p-1.5 rounded-lg text-slate-400 hover:text-purple-400 hover:bg-[#252A36] transition-colors cursor-pointer"
          title="Agent CLI Settings"
          @click="showSettings = true"
        >
          <Settings class="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          class="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-[#252A36] transition-colors cursor-pointer"
          title="Clear conversation"
          @click="clearMessages"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- Active File Context Bar -->
    <div
      v-if="activeTab && activeTab.path !== 'git-graph'"
      class="px-3 py-1.5 bg-[#14161B] border-b border-[#24272E] flex items-center justify-between text-[11px]"
    >
      <div class="flex items-center space-x-1.5 truncate text-slate-300">
        <FileCode class="w-3.5 h-3.5 text-blue-400 shrink-0" />
        <span class="truncate font-mono">{{ activeTab.name }}</span>
      </div>
      <button
        type="button"
        class="text-[10px] px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
        :class="
          includeFileContext
            ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40'
            : 'bg-[#252A36] text-slate-500'
        "
        :title="includeFileContext ? 'File context enabled' : 'File context disabled'"
        @click="includeFileContext = !includeFileContext"
      >
        {{ includeFileContext ? 'Context ON' : 'Context OFF' }}
      </button>
    </div>

    <!-- Messages Chat Container -->
    <div ref="chatContainer" class="flex-1 overflow-y-auto p-3 space-y-3 font-sans text-xs">
      <div v-for="msg in messages" :key="msg.id" class="space-y-1">
        <!-- Sender Header -->
        <div class="flex items-center space-x-1.5 text-[10px] text-slate-400">
          <div
            class="w-4 h-4 rounded flex items-center justify-center text-white"
            :class="msg.role === 'user' ? 'bg-blue-600' : 'bg-gradient-to-tr from-purple-600 to-blue-500'"
          >
            <Bot v-if="msg.role === 'assistant'" class="w-2.5 h-2.5" />
            <span v-else class="text-[9px] font-bold">U</span>
          </div>
          <span class="font-semibold text-slate-300">
            {{ msg.role === 'user' ? 'You' : ai.activeProviderLabel.value }}
          </span>
          <span>&bull; {{ msg.timestamp }}</span>
        </div>

        <!-- Message Body -->
        <div
          class="p-2.5 rounded-lg leading-relaxed select-text"
          :class="
            msg.role === 'user'
              ? 'bg-blue-600/15 border border-blue-500/30 text-slate-100 ml-4'
              : 'bg-[#20242D] border border-[#2F3543] text-slate-200 mr-2'
          "
        >
          <div class="whitespace-pre-wrap">{{ msg.content }}</div>

          <!-- Code Snippet Output Box -->
          <div v-if="msg.codeSnippet" class="mt-2 rounded-lg bg-[#16181E] border border-[#2B303C] overflow-hidden">
            <div class="h-6 px-2 bg-[#1A1D24] border-b border-[#2B303C] flex items-center justify-between text-[10px] text-slate-400 font-mono">
              <span>Code Snippet</span>
              <div class="flex items-center space-x-1">
                <button
                  type="button"
                  class="p-0.5 rounded hover:bg-[#252A36] text-slate-400 hover:text-white transition-colors cursor-pointer"
                  title="Copy code"
                  @click="copyText(msg.codeSnippet, msg.id)"
                >
                  <Check v-if="copiedId === msg.id" class="w-3 h-3 text-emerald-400" />
                  <Copy v-else class="w-3 h-3" />
                </button>
                <button
                  type="button"
                  class="p-0.5 rounded hover:bg-[#252A36] text-purple-400 hover:text-purple-300 transition-colors flex items-center space-x-0.5 cursor-pointer"
                  title="Insert code into active editor"
                  @click="handleApplyCode(msg.codeSnippet)"
                >
                  <ArrowRightToLine class="w-3 h-3" />
                  <span>Insert</span>
                </button>
              </div>
            </div>
            <pre class="p-2 font-mono text-[11px] text-emerald-300 overflow-x-auto leading-relaxed select-text"><code>{{ msg.codeSnippet }}</code></pre>
          </div>
        </div>
      </div>

      <!-- Thinking Indicator -->
      <div
        v-if="isGenerating"
        class="flex items-center justify-between text-xs text-purple-300 py-1.5 px-2.5 rounded-lg bg-purple-500/10 border border-purple-500/20"
      >
        <div class="flex items-center space-x-2 animate-pulse">
          <Sparkles class="w-3.5 h-3.5 animate-spin text-purple-400" />
          <span>{{ ai.activeProviderLabel.value }} is thinking ({{ ai.reasoningEffort.value }})...</span>
        </div>
        <button
          type="button"
          class="text-[10px] text-slate-400 hover:text-rose-400 cursor-pointer px-1.5 py-0.5 rounded-lg bg-[#181A20] transition-colors"
          @click="cancelGenerating"
        >
          Cancel
        </button>
      </div>
    </div>

    <!-- Bottom Input Box with Lattice-Style Agent CLI Picker -->
    <div class="p-2.5 border-t border-[#24272E] bg-[#1A1D23] shrink-0">
      <div class="bg-[#20242D] border border-[#32394C] focus-within:border-purple-500 rounded-lg p-1.5 flex flex-col space-y-1.5 transition-colors">
        <textarea
          v-model="inputPrompt"
          rows="2"
          :placeholder="`Ask ${ai.activeProviderLabel.value}... (Enter to send)`"
          class="w-full bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none resize-none leading-relaxed font-sans"
          @keydown="handleKeyDown"
        ></textarea>

        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[#2B303C]/60 text-[10px] text-slate-400 min-w-0">
          <!-- Model & Reasoning Effort Quick Switcher (VS Code style) -->
          <div class="flex items-center gap-1 min-w-0 flex-1 basis-[150px] overflow-hidden">
            <button
              type="button"
              class="p-1 rounded-lg hover:bg-[#2A303D] text-purple-400 hover:text-purple-300 transition-colors cursor-pointer shrink-0"
              :title="`Active Provider: ${ai.activeProviderLabel.value} (Click to switch provider)`"
              @click="showSettings = true"
            >
              <Network v-if="ai.cliProviderId.value === '9router'" class="w-3 h-3 text-emerald-400" />
              <Terminal v-else class="w-3 h-3" />
            </button>

            <select
              :value="ai.cliModel.value"
              class="bg-[#161920] border border-[#2B303C] rounded-lg px-1.5 py-0.5 text-[10px] text-slate-300 font-mono truncate min-w-0 flex-1 w-full focus:outline-none cursor-pointer"
              :title="`Model (${ai.activeProviderLabel.value})`"
              @change="(e) => ai.setCliModel((e.target as HTMLSelectElement).value)"
            >
              <option value="">
                {{ ai.isLoadingModels.value ? 'Loading...' : ai.cliProviderId.value === '9router' ? 'combos' : 'Auto' }}
              </option>
              <option v-for="m in ai.availableModels.value" :key="m.id" :value="m.id">
                {{ m.label }}
              </option>
              <option
                v-if="ai.cliModel.value && !ai.availableModels.value.some((m) => m.id === ai.cliModel.value)"
                :value="ai.cliModel.value"
              >
                {{ ai.cliModel.value }}
              </option>
            </select>

            <select
              :value="ai.reasoningEffort.value"
              class="bg-[#161920] border border-[#2B303C] rounded-lg px-1.5 py-0.5 text-[10px] text-purple-300 font-mono shrink-0 max-w-[82px] focus:outline-none cursor-pointer"
              title="Reasoning Effort"
              @change="(e) => ai.setReasoningEffort((e.target as HTMLSelectElement).value as ReasoningEffort)"
            >
              <option v-for="opt in REASONING_EFFORT_OPTIONS" :key="opt.id" :value="opt.id">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <button
            type="button"
            class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-white font-medium flex items-center space-x-1 transition-colors shadow-sm shrink-0 cursor-pointer ml-auto"
            :disabled="!inputPrompt.trim() || isGenerating"
            @click="() => handleSendPrompt()"
          >
            <RotateCw v-if="isGenerating" class="w-3 h-3 animate-spin" />
            <Send v-else class="w-3 h-3" />
            <span>Send</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
