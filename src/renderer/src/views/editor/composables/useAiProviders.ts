import { ref, computed } from 'vue'
import {
  AI_CLI_DISPLAY_NAMES,
  DEFAULT_NINE_ROUTER_URL,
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
  nineRouterUrl: string
  nineRouterApiKey: string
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
        effort: parsed.effort || legacyEffort,
        nineRouterUrl: parsed.nineRouterUrl || DEFAULT_NINE_ROUTER_URL,
        nineRouterApiKey: parsed.nineRouterApiKey || ''
      }
    }
  } catch (err) {
    void err
  }
  return {
    cliProviderId: 'claude',
    cliModel: '',
    effort: legacyEffort,
    nineRouterUrl: DEFAULT_NINE_ROUTER_URL,
    nineRouterApiKey: ''
  }
}

const initial = loadInitialState()

const cliProviderId = ref<AiCliProviderId>(initial.cliProviderId)
const cliModel = ref<string>(initial.cliModel)
const reasoningEffort = ref<ReasoningEffort>(initial.effort)
const nineRouterUrl = ref<string>(initial.nineRouterUrl)
const nineRouterApiKey = ref<string>(initial.nineRouterApiKey)
const detectedClis = ref<AiCliProviderInfo[]>([])
const isDetectingClis = ref(false)
const availableModels = ref<AiCliModelOption[]>([])
const isLoadingModels = ref(false)

function persistState(): void {
  try {
    const state: StoredCliState = {
      cliProviderId: cliProviderId.value,
      cliModel: cliModel.value,
      effort: reasoningEffort.value,
      nineRouterUrl: nineRouterUrl.value,
      nineRouterApiKey: nineRouterApiKey.value
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    localStorage.setItem('antigravity_reasoning_effort', reasoningEffort.value)
  } catch (err) {
    void err
  }
}

export function useAiProviders() {
  const activeCliInfo = computed(() => {
    return detectedClis.value.find((c) => c.id === cliProviderId.value) || null
  })

  const isProviderConfigured = computed(() => {
    if (cliProviderId.value === '9router') {
      return Boolean(nineRouterUrl.value.trim())
    }
    if (detectedClis.value.length === 0) return true
    return Boolean(activeCliInfo.value?.installed)
  })

  const activeProviderLabel = computed(() => {
    return AI_CLI_DISPLAY_NAMES[cliProviderId.value] || cliProviderId.value
  })

  const activeModelLabel = computed(() => {
    const m = cliModel.value.trim()
    if (!m) return cliProviderId.value === '9router' ? 'combos' : 'Default Model'
    const found = availableModels.value.find((opt) => opt.id === m)
    return found ? found.label : m
  })

  async function fetchCliModels(
    providerId: AiCliProviderId = cliProviderId.value,
    overrideOptions?: { nineRouterUrl?: string; nineRouterApiKey?: string }
  ): Promise<AiCliModelOption[]> {
    if (!window.api?.listAiCliModels) return []
    isLoadingModels.value = true
    try {
      const list = await window.api.listAiCliModels(providerId, {
        nineRouterUrl: overrideOptions?.nineRouterUrl ?? nineRouterUrl.value,
        nineRouterApiKey: overrideOptions?.nineRouterApiKey ?? nineRouterApiKey.value
      })
      availableModels.value = list
      return list
    } catch {
      availableModels.value = []
      return []
    } finally {
      isLoadingModels.value = false
    }
  }

  async function testNineRouterConnection(overrideOptions?: {
    nineRouterUrl?: string
    nineRouterApiKey?: string
  }): Promise<{
    ok: boolean
    baseUrl: string
    modelCount?: number
    models?: AiCliModelOption[]
    error?: string
  }> {
    if (!window.api?.testNineRouterConnection) {
      return {
        ok: false,
        baseUrl: overrideOptions?.nineRouterUrl ?? nineRouterUrl.value,
        error: '9Router IPC bridge is unavailable. Restart the app.'
      }
    }
    const res = await window.api.testNineRouterConnection({
      nineRouterUrl: overrideOptions?.nineRouterUrl ?? nineRouterUrl.value,
      nineRouterApiKey: overrideOptions?.nineRouterApiKey ?? nineRouterApiKey.value
    })
    if (res.ok && res.models) {
      availableModels.value = res.models
    }
    return res
  }

  async function detectCliProviders(overrideOptions?: {
    nineRouterUrl?: string
    nineRouterApiKey?: string
  }): Promise<AiCliProviderInfo[]> {
    if (!window.api?.detectAiCliProviders) return []
    isDetectingClis.value = true
    try {
      const list = (await window.api.detectAiCliProviders({
        nineRouterUrl: overrideOptions?.nineRouterUrl ?? nineRouterUrl.value,
        nineRouterApiKey: overrideOptions?.nineRouterApiKey ?? nineRouterApiKey.value
      })) as AiCliProviderInfo[]
      detectedClis.value = list
      const current = list.find((c) => c.id === cliProviderId.value)
      if (!current?.installed && cliProviderId.value !== '9router') {
        const firstInstalled = list.find((c) => c.installed)
        if (firstInstalled) {
          cliProviderId.value = firstInstalled.id
          persistState()
        }
      }
      void fetchCliModels(cliProviderId.value, overrideOptions)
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
    nineRouterUrl?: string
    nineRouterApiKey?: string
  }): void {
    const providerChanged = next.cliProviderId && next.cliProviderId !== cliProviderId.value
    const nineRouterChanged =
      (next.nineRouterUrl !== undefined && next.nineRouterUrl !== nineRouterUrl.value) ||
      (next.nineRouterApiKey !== undefined && next.nineRouterApiKey !== nineRouterApiKey.value)

    if (next.cliProviderId) cliProviderId.value = next.cliProviderId
    if (next.cliModel !== undefined) cliModel.value = next.cliModel
    if (next.effort) reasoningEffort.value = next.effort
    if (next.nineRouterUrl !== undefined) {
      nineRouterUrl.value = next.nineRouterUrl.trim() || DEFAULT_NINE_ROUTER_URL
    }
    if (next.nineRouterApiKey !== undefined) {
      nineRouterApiKey.value = next.nineRouterApiKey.trim()
    }
    persistState()
    if (providerChanged || (cliProviderId.value === '9router' && nineRouterChanged)) {
      void fetchCliModels(cliProviderId.value)
      if (nineRouterChanged) {
        void detectCliProviders()
      }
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
      messages: [
        { role: 'system', content: params.systemPrompt },
        ...params.messages
      ],
      model: cliModel.value.trim() || undefined,
      reasoningEffort: reasoningEffort.value,
      nineRouterUrl: nineRouterUrl.value.trim() || DEFAULT_NINE_ROUTER_URL,
      nineRouterApiKey: nineRouterApiKey.value.trim() || undefined
    })
  }

  return {
    cliProviderId,
    cliModel,
    reasoningEffort,
    nineRouterUrl,
    nineRouterApiKey,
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
    testNineRouterConnection,
    applyConfig,
    setCliProvider,
    setCliModel,
    setReasoningEffort,
    sendCompletion
  }
}
