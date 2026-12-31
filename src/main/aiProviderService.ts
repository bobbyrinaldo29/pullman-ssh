import { net } from 'electron'
import { spawn } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

export type AiCliProviderId =
  | 'claude'
  | 'codex'
  | 'agy'
  | 'gemini'
  | 'opencode'
  | 'cursor-agent'
  | '9router'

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

export interface NineRouterOptions {
  nineRouterUrl?: string
  nineRouterApiKey?: string
}

export const DEFAULT_NINE_ROUTER_URL = 'http://localhost:20128/v1'

const CLI_PROVIDERS: ReadonlyArray<{
  id: AiCliProviderId
  name: string
  binary: string
  description: string
}> = [
  {
    id: '9router',
    name: '9Router',
    binary: '9router',
    description: '9Router OpenAI-compatible AI gateway (local or remote)'
  },
  {
    id: 'claude',
    name: 'Claude Code',
    binary: 'claude',
    description: 'Anthropic Claude Code CLI (signed-in local session)'
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    binary: 'codex',
    description: 'OpenAI Codex CLI (signed-in local session)'
  },
  {
    id: 'agy',
    name: 'Antigravity (agy)',
    binary: 'agy',
    description: 'Google Antigravity CLI agent runtime'
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    binary: 'gemini',
    description: 'Google Gemini CLI agent'
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    binary: 'opencode',
    description: 'OpenCode terminal coding agent'
  },
  {
    id: 'cursor-agent',
    name: 'Cursor Agent',
    binary: 'cursor-agent',
    description: 'Cursor Agent CLI'
  }
]

function normalizeNineRouterBaseUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed) return DEFAULT_NINE_ROUTER_URL
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
  if (/\/v1$/i.test(withScheme)) return withScheme
  return `${withScheme}/v1`
}

function buildNineRouterHeaders(apiKey?: string, includeJsonContentType = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json'
  }
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json'
  }
  const key = apiKey?.trim()
  if (key) {
    headers['Authorization'] = `Bearer ${key}`
  }
  return headers
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await net.fetch(url, {
      ...init,
      signal: controller.signal
    })
  } finally {
    clearTimeout(timer)
  }
}

function getAugmentedPath(): string {
  const home = os.homedir()
  const extraDirs = [
    path.join(home, '.local', 'bin'),
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
    '/usr/local/bin',
    path.join(home, '.npm-global', 'bin'),
    path.join(home, '.bun', 'bin'),
    path.join(home, '.cargo', 'bin'),
    '/usr/bin',
    '/bin'
  ]
  const current = (process.env.PATH || '').split(path.delimiter).filter(Boolean)
  return Array.from(new Set([...extraDirs, ...current])).join(path.delimiter)
}

function resolveBinary(binary: string): string | null {
  const searchDirs = getAugmentedPath().split(path.delimiter).filter(Boolean)
  for (const dir of searchDirs) {
    const candidate = path.join(dir, binary)
    try {
      const stat = fs.statSync(candidate)
      if (stat.isFile()) {
        fs.accessSync(candidate, fs.constants.X_OK)
        return candidate
      }
    } catch {
      // ignore missing or non-executable entries
    }
  }
  return null
}

class AiProviderService {
  private async probeNineRouterEndpoint(options?: NineRouterOptions): Promise<boolean> {
    const baseUrl = normalizeNineRouterBaseUrl(options?.nineRouterUrl)
    try {
      const res = await fetchWithTimeout(
        `${baseUrl}/models`,
        {
          method: 'GET',
          headers: buildNineRouterHeaders(options?.nineRouterApiKey)
        },
        2000
      )
      return res.ok || res.status === 401 || res.status === 403
    } catch {
      return false
    }
  }

  private async fetchNineRouterModels(options?: NineRouterOptions): Promise<{
    ok: boolean
    baseUrl: string
    models: AiCliModelOption[]
    error?: string
  }> {
    const baseUrl = normalizeNineRouterBaseUrl(options?.nineRouterUrl)
    try {
      const res = await fetchWithTimeout(
        `${baseUrl}/models`,
        {
          method: 'GET',
          headers: buildNineRouterHeaders(options?.nineRouterApiKey)
        },
        8000
      )
      const json = (await res.json().catch(() => null)) as {
        data?: Array<{ id?: string; owned_by?: string }>
        error?: { message?: string }
      } | null

      if (!res.ok) {
        return {
          ok: false,
          baseUrl,
          models: [],
          error: json?.error?.message || `HTTP ${res.status} ${res.statusText}`
        }
      }

      const rawList = Array.isArray(json?.data) ? json.data : []
      const models: AiCliModelOption[] = []
      const seen = new Set<string>()
      for (const item of rawList) {
        const id = typeof item?.id === 'string' ? item.id.trim() : ''
        if (!id || seen.has(id)) continue
        seen.add(id)
        const owner = typeof item?.owned_by === 'string' ? item.owned_by.trim() : ''
        models.push({
          id,
          label: owner && owner !== id ? `${id} (${owner})` : id
        })
      }

      return { ok: true, baseUrl, models }
    } catch (err) {
      return {
        ok: false,
        baseUrl,
        models: [],
        error: err instanceof Error ? err.message : String(err)
      }
    }
  }

  public async testNineRouterConnection(options?: NineRouterOptions): Promise<{
    ok: boolean
    baseUrl: string
    modelCount?: number
    models?: AiCliModelOption[]
    error?: string
  }> {
    const res = await this.fetchNineRouterModels(options)
    if (!res.ok) {
      return {
        ok: false,
        baseUrl: res.baseUrl,
        error: res.error || `Unable to reach 9Router at ${res.baseUrl}`
      }
    }
    return {
      ok: true,
      baseUrl: res.baseUrl,
      modelCount: res.models.length,
      models: res.models
    }
  }

  public async detectLocalCliProviders(options?: NineRouterOptions): Promise<AiCliProviderInfo[]> {
    const nineRouterBaseUrl = normalizeNineRouterBaseUrl(options?.nineRouterUrl)
    const nineRouterReachable = await this.probeNineRouterEndpoint(options)

    return CLI_PROVIDERS.map((p) => {
      const binaryPath = resolveBinary(p.binary)
      if (p.id === '9router') {
        return {
          ...p,
          installed: nineRouterReachable || !!binaryPath,
          binaryPath: nineRouterReachable ? nineRouterBaseUrl : binaryPath
        }
      }
      return {
        ...p,
        installed: !!binaryPath,
        binaryPath
      }
    })
  }

  public async listCliModels(
    providerId: AiCliProviderId,
    options?: NineRouterOptions
  ): Promise<AiCliModelOption[]> {
    if (providerId === '9router') {
      const res = await this.fetchNineRouterModels(options)
      if (res.ok && res.models.length > 0) {
        return res.models
      }
      return [{ id: 'combos', label: 'combos' }]
    }

    const fallbackByProvider: Record<AiCliProviderId, AiCliModelOption[]> = {
      '9router': [{ id: 'combos', label: 'combos' }],
      claude: [
        { id: 'sonnet', label: 'Claude Sonnet' },
        { id: 'opus', label: 'Claude Opus' },
        { id: 'haiku', label: 'Claude Haiku' }
      ],
      codex: [
        { id: 'gpt-5-codex', label: 'GPT-5 Codex' },
        { id: 'o3', label: 'o3' },
        { id: 'o4-mini', label: 'o4-mini' }
      ],
      agy: [
        { id: 'gemini-4-hydrogen-high', label: 'Gemini 4 Hydrogen (High)' },
        { id: 'gemini-4-hydrogen-xhigh', label: 'Gemini 4 Hydrogen (XHigh)' },
        { id: 'gemini-4-hydrogen-medium', label: 'Gemini 4 Hydrogen (Medium)' },
        { id: 'gemini-4-hydrogen-low', label: 'Gemini 4 Hydrogen (Low)' }
      ],
      gemini: [
        { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
        { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' }
      ],
      opencode: [],
      'cursor-agent': [
        { id: 'auto', label: 'Auto' },
        { id: 'sonnet-4', label: 'Claude Sonnet 4' },
        { id: 'gpt-4o', label: 'GPT-4o' }
      ]
    }

    const binPath = resolveBinary(
      CLI_PROVIDERS.find((p) => p.id === providerId)?.binary || providerId
    )
    if (!binPath || (providerId !== 'agy' && providerId !== 'opencode')) {
      return fallbackByProvider[providerId] || []
    }

    return new Promise((resolve) => {
      let stdout = ''
      let finished = false

      const child = spawn(binPath, ['models'], {
        env: {
          ...process.env,
          PATH: getAugmentedPath(),
          NO_COLOR: '1',
          TERM: 'dumb'
        },
        stdio: ['ignore', 'pipe', 'pipe']
      })

      const timer = setTimeout(() => {
        if (!finished) {
          finished = true
          try {
            child.kill('SIGTERM')
          } catch {
            // ignore
          }
          resolve(fallbackByProvider[providerId] || [])
        }
      }, 15000)

      child.stdout?.on('data', (chunk) => {
        stdout += chunk.toString('utf-8')
      })

      child.on('error', () => {
        if (!finished) {
          finished = true
          clearTimeout(timer)
          resolve(fallbackByProvider[providerId] || [])
        }
      })

      child.on('close', () => {
        if (!finished) {
          finished = true
          clearTimeout(timer)
          // Strip ANSI sequences and carriage-return spinner lines
          const stripped = stdout.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
          const lines = stripped
            .split(/[\r\n]+/)
            .map((l) => l.trim())
            .filter(
              (l) =>
                l.length > 0 &&
                !l.includes('Fetching available models') &&
                !l.startsWith('⠋') &&
                !l.startsWith('⠙') &&
                !l.startsWith('⠹') &&
                !l.startsWith('⠸') &&
                !l.startsWith('⠼') &&
                !l.startsWith('⠴') &&
                !l.startsWith('⠦') &&
                !l.startsWith('⠧') &&
                !l.startsWith('⠇') &&
                !l.startsWith('⠏')
            )

          const parsed: AiCliModelOption[] = []
          const seen = new Set<string>()
          for (const line of lines) {
            const match = line.match(/^([^\s]+)\s+(.+)$/)
            const id = match ? match[1].trim() : line.split(/\s+/)[0]
            const label = match ? match[2].trim() : id
            if (id && !seen.has(id)) {
              seen.add(id)
              parsed.push({ id, label })
            }
          }

          resolve(parsed.length > 0 ? parsed : fallbackByProvider[providerId] || [])
        }
      })
    })
  }

  private async runNineRouterAgent(input: {
    prompt: string
    messages?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
    model?: string
    reasoningEffort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max'
    nineRouterUrl?: string
    nineRouterApiKey?: string
  }): Promise<{ ok: boolean; text?: string; error?: string }> {
    const baseUrl = normalizeNineRouterBaseUrl(input.nineRouterUrl)
    const model = input.model?.trim() || 'combos'
    const chatMessages =
      input.messages && input.messages.length > 0
        ? input.messages
        : [{ role: 'user' as const, content: input.prompt }]

    const executeRequest = async (includeReasoning: boolean): Promise<{
      status: number
      ok: boolean
      statusText: string
      data: {
        choices?: Array<{
          message?: {
            content?: string | Array<{ type?: string; text?: string }>
          }
        }>
        error?: string | { message?: string }
      } | null
    }> => {
      const payload: Record<string, unknown> = {
        model,
        messages: chatMessages,
        stream: false
      }
      if (includeReasoning && input.reasoningEffort) {
        payload.reasoning_effort = input.reasoningEffort
      }
      const res = await fetchWithTimeout(
        `${baseUrl}/chat/completions`,
        {
          method: 'POST',
          headers: buildNineRouterHeaders(input.nineRouterApiKey, true),
          body: JSON.stringify(payload)
        },
        90000
      )
      const data = await res.json().catch(() => null)
      return { status: res.status, ok: res.ok, statusText: res.statusText, data }
    }

    try {
      let result = await executeRequest(Boolean(input.reasoningEffort))
      if (!result.ok && result.status === 400 && input.reasoningEffort) {
        result = await executeRequest(false)
      }

      if (!result.ok) {
        const apiError =
          (typeof result.data?.error === 'object' ? result.data?.error?.message : undefined) ||
          (typeof result.data?.error === 'string' ? result.data.error : '') ||
          `9Router returned HTTP ${result.status} ${result.statusText}`
        return { ok: false, error: apiError }
      }

      const content = result.data?.choices?.[0]?.message?.content
      if (typeof content === 'string' && content.trim()) {
        return { ok: true, text: content.trim() }
      }
      if (Array.isArray(content)) {
        const joined = content
          .map((part) => (typeof part?.text === 'string' ? part.text : ''))
          .join('')
          .trim()
        if (joined) {
          return { ok: true, text: joined }
        }
      }

      return { ok: false, error: '9Router returned an empty response.' }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return {
        ok: false,
        error: `Could not connect to 9Router at ${baseUrl} (${msg}). Ensure 9Router is running or verify the Base URL.`
      }
    }
  }

  public async runCliAgent(input: {
    providerId: AiCliProviderId
    prompt: string
    messages?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
    model?: string
    reasoningEffort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max'
    nineRouterUrl?: string
    nineRouterApiKey?: string
  }): Promise<{ ok: boolean; text?: string; error?: string }> {
    if (input.providerId === '9router') {
      return this.runNineRouterAgent(input)
    }

    const info = CLI_PROVIDERS.find((p) => p.id === input.providerId)
    if (!info) {
      return { ok: false, error: `Unknown CLI provider: ${input.providerId}` }
    }

    const binPath = resolveBinary(info.binary)
    if (!binPath) {
      return {
        ok: false,
        error: `${info.name} (\`${info.binary}\`) was not found on this machine. Please install and sign in to it in Terminal.`
      }
    }

    const args: string[] = []
    let useStdin = false

    if (input.providerId === 'claude') {
      args.push('-p', '--output-format', 'text')
      if (input.model?.trim()) args.push('--model', input.model.trim())
      useStdin = true
    } else if (input.providerId === 'agy') {
      args.push('--output-format', 'text')
      if (input.model?.trim()) args.push('--model', input.model.trim())
      if (input.reasoningEffort) args.push('--effort', input.reasoningEffort)
      args.push(`--print=${input.prompt}`)
    } else if (input.providerId === 'codex') {
      args.push('exec')
      if (input.model?.trim()) args.push('--model', input.model.trim())
      args.push(input.prompt)
    } else if (input.providerId === 'gemini') {
      args.push('-p', input.prompt)
      if (input.model?.trim()) args.push('-m', input.model.trim())
    } else if (input.providerId === 'opencode') {
      args.push('run', input.prompt)
      if (input.model?.trim()) args.push('-m', input.model.trim())
    } else if (input.providerId === 'cursor-agent') {
      args.push('-p', input.prompt)
      if (input.model?.trim()) args.push('--model', input.model.trim())
    }

    return new Promise((resolve) => {
      let stdout = ''
      let stderr = ''
      let finished = false

      const child = spawn(binPath, args, {
        env: {
          ...process.env,
          PATH: getAugmentedPath(),
          NO_COLOR: '1',
          TERM: 'dumb'
        },
        stdio: ['pipe', 'pipe', 'pipe']
      })

      const timer = setTimeout(() => {
        if (!finished) {
          finished = true
          try {
            child.kill('SIGTERM')
          } catch {
            // ignore
          }
          resolve({
            ok: false,
            error: `${info.name} timed out after 90 seconds.`
          })
        }
      }, 90000)

      child.stdout?.on('data', (chunk) => {
        stdout += chunk.toString('utf-8')
      })

      child.stderr?.on('data', (chunk) => {
        stderr += chunk.toString('utf-8')
      })

      child.on('error', (err) => {
        if (!finished) {
          finished = true
          clearTimeout(timer)
          resolve({ ok: false, error: err.message })
        }
      })

      child.on('close', (code) => {
        if (!finished) {
          finished = true
          clearTimeout(timer)
          const cleanOut = stdout.trim()
          const cleanErr = stderr.trim()
          if (code === 0 && cleanOut) {
            resolve({ ok: true, text: cleanOut })
          } else if (cleanOut && !cleanErr) {
            resolve({ ok: true, text: cleanOut })
          } else {
            resolve({
              ok: false,
              error: cleanErr || cleanOut || `${info.name} exited with code ${code}`
            })
          }
        }
      })

      try {
        if (useStdin && child.stdin) {
          child.stdin.write(input.prompt)
        }
        child.stdin?.end()
      } catch {
        // ignore stdin close error
      }
    })
  }
}

export const aiProviderService = new AiProviderService()
