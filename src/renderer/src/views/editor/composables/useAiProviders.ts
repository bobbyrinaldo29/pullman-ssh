import { ref, computed } from 'vue'
import {
  AI_CLI_DISPLAY_NAMES,
  type AiCliModelOption,
  type AiCliProviderId,
  type AiCliProviderInfo,
  type ReasoningEffort
} from '../types/aiProvider'

const STORAGE_KEY = 'pullman_ai_cli_config_v1'

interface StoredCliState {
  cliProviderId: AiCliProviderId
  cliModel: string
  effort: ReasoningEffort
}

function loadInitialState(): StoredCliState {
  const legacyEffort = (localStorage.getItem('antigravity_reasoning_effort') as ReasoningEffort) || 'medium'
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredCliState>
      return {
        cliProviderId: parsed.cliProviderId || 'claude',
        cliModel: parsed.cliModel || '',
        effort: parsed.effort || legacyEffort
      }
    }
  } catch {
    // ignore malformed persisted state
  }
  return {
    cliProviderId: 'claude',
    cliModel: '',
    effort: legacyEffort
  }
}

const initial = loadInitialState()

const cliProviderId = ref<AiCliProviderId>(initial.cliProviderId)
const cliModel = ref<string>(initial.cliModel)
const reasoningEffort = ref<ReasoningEffort>(initial.effort)
const detectedClis = ref<AiCliProviderInfo[]>([])
const isDetectingClis = ref(false)
const availableModels = ref<AiCliModelOption[]>([])
const isLoadingModels = ref(false)

function persistState(): void {
  try {
    const state: StoredCliState = {
      cliProviderId: cliProviderId.value,
      cliModel: cliModel.value,
      effort: reasoningEffort.value
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    localStorage.setItem('antigravity_reasoning_effort', reasoningEffort.value)
  } catch {
    // ignore storage errors
  }
}

export function useAiProviders() {
  const activeCliInfo = computed(() => {
    return detectedClis.value.find((c) => c.id === cliProviderId.value) || null
  })

  const isProviderConfigured = computed(() => {
    if (detectedClis.value.length === 0) return true
    return Boolean(activeCliInfo.value?.installed)
  })

  const activeProviderLabel = computed(() => {
    return AI_CLI_DISPLAY_NAMES[cliProviderId.value] || cliProviderId.value
  })

  const activeModelLabel = computed(() => {
    const m = cliModel.value.trim()
    if (!m) return 'Default Model'
    const found = availableModels.value.find((opt) => opt.id === m)
    return found ? found.label : m
  })

  async function fetchCliModels(providerId: AiCliProviderId = cliProviderId.value): Promise<AiCliModelOption[]> {
    if (!window.api?.listAiCliModels) return []
    isLoadingModels.value = true
    try {
      const list = await window.api.listAiCliModels(providerId)
      availableModels.value = list
      return list
    } catch {
      availableModels.value = []
      return []
    } finally {
      isLoadingModels.value = false
    }
  }

  async function detectCliProviders(): Promise<AiCliProviderInfo[]> {
    if (!window.api?.detectAiCliProviders) return []
    isDetectingClis.value = true
    try {
      const list = (await window.api.detectAiCliProviders()) as AiCliProviderInfo[]
      detectedClis.value = list
      const current = list.find((c) => c.id === cliProviderId.value)
      if (!current?.installed) {
        const firstInstalled = list.find((c) => c.installed)
        if (firstInstalled) {
          cliProviderId.value = firstInstalled.id
          persistState()
        }
      }
      void fetchCliModels(cliProviderId.value)
      return list
    } catch {
      return []
    } finally {
      isDetectingClis.value = false
    }
  }

  function applyConfig(next: {
    cliProviderId?: AiCliProviderId
    cliModel?: string
    effort?: ReasoningEffort
  }): void {
    const providerChanged = next.cliProviderId && next.cliProviderId !== cliProviderId.value
    if (next.cliProviderId) cliProviderId.value = next.cliProviderId
    if (next.cliModel !== undefined) cliModel.value = next.cliModel
    if (next.effort) reasoningEffort.value = next.effort
    persistState()
    if (providerChanged) {
      void fetchCliModels(cliProviderId.value)
    }
  }

  function setCliProvider(id: AiCliProviderId): void {
    const changed = id !== cliProviderId.value
    cliProviderId.value = id
    if (changed) {
      cliModel.value = ''
    }
    persistState()
    void fetchCliModels(id)
  }

  function setCliModel(modelId: string): void {
    cliModel.value = modelId.trim()
    persistState()
  }

  function setReasoningEffort(effort: ReasoningEffort): void {
    reasoningEffort.value = effort
    persistState()
  }

  async function sendCompletion(params: {
    systemPrompt: string
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
  }): Promise<{ ok: boolean; text?: string; error?: string }> {
    if (!window.api?.runAiCliAgent) {
      return { ok: false, error: 'Local CLI agent bridge is unavailable. Restart the app.' }
    }

    const combinedPrompt = [
      params.systemPrompt,
      '',
      ...params.messages.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}:\n${m.content}`)
    ].join('\n\n')

    return window.api.runAiCliAgent({
      providerId: cliProviderId.value,
      prompt: combinedPrompt,
      model: cliModel.value.trim() || undefined,
      reasoningEffort: reasoningEffort.value
    })
  }

  return {
    cliProviderId,
    cliModel,
    reasoningEffort,
    detectedClis,
    isDetectingClis,
    availableModels,
    isLoadingModels,
    isProviderConfigured,
    activeCliInfo,
    activeProviderLabel,
    activeModelLabel,
    detectCliProviders,
    fetchCliModels,
    applyConfig,
    setCliProvider,
    setCliModel,
    setReasoningEffort,
    sendCompletion
  }
}
