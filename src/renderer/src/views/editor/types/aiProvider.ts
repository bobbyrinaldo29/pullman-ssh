export type AiCliProviderId =
  | 'claude'
  | 'codex'
  | 'agy'
  | 'gemini'
  | 'opencode'
  | 'cursor-agent'
  | '9router'

export const DEFAULT_NINE_ROUTER_URL = 'http://localhost:20128/v1'

export type ReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export interface AiCliProviderInfo {
  id: AiCliProviderId
  name: string
  binary: string
  description: string
  installed: boolean
  binaryPath: string | null
}

export interface AiCliModelOption {
  id: string
  label: string
}

export const REASONING_EFFORT_OPTIONS: ReadonlyArray<{
  id: ReasoningEffort
  label: string
  shortLabel: string
  description: string
}> = [
  { id: 'low', label: 'Low', shortLabel: 'Low', description: 'Fastest responses, light reasoning' },
  { id: 'medium', label: 'Medium', shortLabel: 'Medium', description: 'Balanced speed & reasoning depth' },
  { id: 'high', label: 'High', shortLabel: 'High', description: 'Deep analysis for complex tasks' },
  { id: 'xhigh', label: 'Extra High', shortLabel: 'XHigh', description: 'Extended verification & planning' },
  { id: 'max', label: 'Max', shortLabel: 'Max', description: 'Maximum thinking budget' }
]

export const AI_CLI_DISPLAY_NAMES: Record<AiCliProviderId, string> = {
  '9router': '9Router',
  claude: 'Claude Code',
  codex: 'Codex CLI',
  agy: 'Antigravity (agy)',
  gemini: 'Gemini CLI',
  opencode: 'OpenCode',
  'cursor-agent': 'Cursor Agent'
}
