<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import {
  Sparkles,
  Send,
  RotateCw,
  Check,
  Copy,
  X,
  Zap,
  Bug,
  BookOpen,
  Code
} from 'lucide-vue-next'
import { EditorTab } from '../types'
import { useAiProviders } from '../composables/useAiProviders'

const props = defineProps<{
  isOpen: boolean
  activeTab: EditorTab | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'apply-code', code: string): void
}>()

const ai = useAiProviders()

const promptInput = ref('')
const isGenerating = ref(false)
const generatedCode = ref('')
const generatedExplanation = ref('')
const copied = ref(false)
const inputRef = ref<HTMLInputElement | null>(null)

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      if (ai.detectedClis.value.length === 0) {
        void ai.detectCliProviders()
      }
      nextTick(() => {
        inputRef.value?.focus()
      })
    } else {
      promptInput.value = ''
      generatedCode.value = ''
      generatedExplanation.value = ''
      isGenerating.value = false
    }
  }
)

async function handleGenerate(customPrompt?: string): Promise<void> {
  const query = (customPrompt || promptInput.value).trim()
  if (!query || isGenerating.value) return

  isGenerating.value = true
  generatedCode.value = ''
  generatedExplanation.value = ''

  const tab = props.activeTab
  const lang = tab?.language || 'Code'
  const fileContent = tab?.content || ''
  const fileName = tab?.name || 'File'

  if (ai.isProviderConfigured.value) {
    try {
      const systemPrompt = `You are an elite AI coding assistant. Generate or edit code for ${fileName} (${lang}).
Provide the code inside a markdown code block (\`\`\`${lang.toLowerCase()}\n...\n\`\`\`).
Keep explanations concise (1-2 sentences maximum). Return high quality, clean, production-ready code.`

      const contextSnippet = fileContent.length > 15000 ? fileContent.slice(0, 15000) : fileContent
      const userContent = `[Active File: ${fileName}]\n\`\`\`${lang.toLowerCase()}\n${contextSnippet}\n\`\`\`\n\nUser Request: ${query}`

      const res = await ai.sendCompletion({
        systemPrompt,
        messages: [{ role: 'user', content: userContent }]
      })

      if (res.ok && res.text) {
        const raw = res.text
        const codeMatch = raw.match(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/)

        if (codeMatch) {
          generatedCode.value = codeMatch[1].trim()
          generatedExplanation.value = raw.replace(/```[a-zA-Z0-9_-]*\n[\s\S]*?```/g, '').trim()
        } else {
          generatedCode.value = raw.trim()
        }
      } else {
        generatedExplanation.value = `Error: ${res.error || 'Request failed'}`
        generatedCode.value = generateFallbackCode(query, lang)
      }
    } catch (err) {
      generatedExplanation.value = `Connection Error: ${err instanceof Error ? err.message : String(err)}`
      generatedCode.value = generateFallbackCode(query, lang)
    }
  } else {
    await new Promise((r) => setTimeout(r, 450))
    generatedExplanation.value = 'Offline Smart Mode (Install & select an Agent CLI in sidebar ⚙️).'
    generatedCode.value = generateFallbackCode(query, lang)
  }

  isGenerating.value = false
}

function generateFallbackCode(query: string, lang: string): string {
  const q = query.toLowerCase()
  if (lang === 'PHP') {
    if (q.includes('format') || q.includes('currency')) {
      return `function formatRupiah(int|float $amount): string {\n    return 'Rp ' . number_format($amount, 0, ',', '.');\n}`
    }
    if (q.includes('valid') || q.includes('email')) {
      return `function validateEmail(string $email): bool {\n    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;\n}`
    }
    return `// AI Generated snippet for PHP\nfunction handleOperation(): array {\n    try {\n        // Your business logic\n        return ['success' => true];\n    } catch (\\Throwable $e) {\n        return ['success' => false, 'error' => $e->getMessage()];\n    }\n}`
  }

  if (q.includes('format') || q.includes('currency')) {
    return `export function formatCurrency(amount: number): string {\n  return new Intl.NumberFormat('id-ID', {\n    style: 'currency',\n    currency: 'IDR',\n    minimumFractionDigits: 0\n  }).format(amount)\n}`
  }
  return `// AI Generated snippet\nexport async function executeTask<T>(task: () => Promise<T>): Promise<T | null> {\n  try {\n    return await task()\n  } catch (err) {\n    console.error('Task error:', err)\n    return null\n  }\n}`
}

function handleApply(): void {
  if (!generatedCode.value) return
  emit('apply-code', generatedCode.value)
  emit('close')
}

async function handleCopy(): Promise<void> {
  if (!generatedCode.value) return
  await navigator.clipboard.writeText(generatedCode.value)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 1500)
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    emit('close')
  } else if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleGenerate()
  }
}
</script>

<template>
  <div
    v-if="isOpen"
    class="absolute top-3 left-1/2 -translate-x-1/2 w-[92%] max-w-2xl z-40 bg-[#1A1D24] border border-purple-500/50 rounded-xl shadow-2xl overflow-hidden backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-150 text-slate-200 select-none"
  >
    <!-- Top Header Bar -->
    <div class="px-3.5 py-2 bg-[#14161C] border-b border-[#2B303C] flex items-center justify-between text-xs">
      <div class="flex items-center space-x-2">
        <div class="w-5 h-5 rounded-md bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center text-white shadow">
          <Sparkles class="w-3 h-3" />
        </div>
        <span class="font-bold text-slate-100 text-[11px] uppercase tracking-wider">AI Gen</span>
        <span
          class="px-1.5 py-0.5 rounded text-[9px] font-mono border"
          :class="ai.isProviderConfigured.value ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-amber-500/15 border-amber-500/30 text-amber-300'"
        >
          {{ ai.isProviderConfigured.value ? `${ai.activeProviderLabel.value} • ${ai.activeModelLabel.value}` : 'Smart Offline' }}
        </span>
      </div>

      <button
        type="button"
        class="p-1 rounded text-slate-400 hover:text-white hover:bg-[#252A36] transition-colors"
        title="Close (Esc)"
        @click="emit('close')"
      >
        <X class="w-4 h-4" />
      </button>
    </div>

    <!-- Input Box -->
    <div class="p-3 space-y-2.5">
      <div class="relative flex items-center">
        <input
          ref="inputRef"
          v-model="promptInput"
          type="text"
          placeholder="Describe code to generate or edit (e.g. 'helper to format currency', 'add input validation')..."
          class="w-full bg-[#121418] border border-[#303746] focus:border-purple-500 rounded-lg pl-3 pr-20 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none transition-colors"
          @keydown="handleKeydown"
        />

        <div class="absolute right-1.5 flex items-center space-x-1">
          <button
            type="button"
            class="px-2.5 py-1 rounded-md bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:opacity-40 text-white text-[11px] font-medium flex items-center space-x-1 shadow transition-all"
            :disabled="!promptInput.trim() || isGenerating"
            @click="() => handleGenerate()"
          >
            <RotateCw v-if="isGenerating" class="w-3 h-3 animate-spin" />
            <Send v-else class="w-3 h-3" />
            <span>Gen</span>
          </button>
        </div>
      </div>

      <!-- Quick Chips -->
      <div class="flex items-center space-x-1.5 overflow-x-auto text-[11px] no-scrollbar">
        <button
          type="button"
          class="px-2 py-0.5 rounded-full bg-[#202530] hover:bg-purple-600 hover:text-white border border-[#2F374A] text-slate-300 shrink-0 flex items-center space-x-1 transition-colors"
          @click="handleGenerate('Generate standard helper function with error handling')"
        >
          <Code class="w-2.5 h-2.5" />
          <span>Helper Function</span>
        </button>
        <button
          type="button"
          class="px-2 py-0.5 rounded-full bg-[#202530] hover:bg-purple-600 hover:text-white border border-[#2F374A] text-slate-300 shrink-0 flex items-center space-x-1 transition-colors"
          @click="handleGenerate('Refactor and optimize performance of this routine')"
        >
          <Zap class="w-2.5 h-2.5" />
          <span>Refactor</span>
        </button>
        <button
          type="button"
          class="px-2 py-0.5 rounded-full bg-[#202530] hover:bg-purple-600 hover:text-white border border-[#2F374A] text-slate-300 shrink-0 flex items-center space-x-1 transition-colors"
          @click="handleGenerate('Audit code and add input validation to prevent bugs')"
        >
          <Bug class="w-2.5 h-2.5" />
          <span>Validation & Fix</span>
        </button>
        <button
          type="button"
          class="px-2 py-0.5 rounded-full bg-[#202530] hover:bg-purple-600 hover:text-white border border-[#2F374A] text-slate-300 shrink-0 flex items-center space-x-1 transition-colors"
          @click="handleGenerate('Add comprehensive documentation and docblocks')"
        >
          <BookOpen class="w-2.5 h-2.5" />
          <span>Docstring</span>
        </button>
      </div>

      <!-- Loading State -->
      <div v-if="isGenerating" class="py-4 flex items-center justify-center space-x-2 text-xs text-purple-400 animate-pulse">
        <Sparkles class="w-4 h-4 animate-spin text-purple-400" />
        <span>{{ ai.activeProviderLabel.value }} is processing code...</span>
      </div>

      <!-- Result Code Box -->
      <div
        v-if="generatedCode && !isGenerating"
        class="mt-2 rounded-lg bg-[#121418] border border-[#2F374A] overflow-hidden"
      >
        <div class="px-3 py-1.5 bg-[#171A21] border-b border-[#2B3242] flex items-center justify-between text-[11px] text-slate-400">
          <span class="truncate font-mono text-[10px] text-purple-300">
            {{ generatedExplanation || 'Generated Output' }}
          </span>

          <div class="flex items-center space-x-1 shrink-0">
            <button
              type="button"
              class="px-2 py-0.5 rounded bg-[#252A36] hover:bg-[#32394C] text-slate-300 flex items-center space-x-1 transition-colors text-[10px]"
              @click="handleCopy"
            >
              <Check v-if="copied" class="w-2.5 h-2.5 text-emerald-400" />
              <Copy v-else class="w-2.5 h-2.5" />
              <span>{{ copied ? 'Copied' : 'Copy' }}</span>
            </button>
            <button
              type="button"
              class="px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium flex items-center space-x-1 transition-colors text-[10px] shadow"
              @click="handleApply"
            >
              <Check class="w-3 h-3" />
              <span>Insert Code</span>
            </button>
          </div>
        </div>

        <pre class="p-3 font-mono text-[11px] text-emerald-300 max-h-56 overflow-y-auto leading-relaxed select-text bg-[#0F1115]"><code>{{ generatedCode }}</code></pre>
      </div>
    </div>
  </div>
</template>

