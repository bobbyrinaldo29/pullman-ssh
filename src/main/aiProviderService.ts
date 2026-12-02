import { spawn } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

export type AiCliProviderId = 'claude' | 'codex' | 'agy' | 'gemini' | 'opencode' | 'cursor-agent'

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

const CLI_PROVIDERS: ReadonlyArray<{
  id: AiCliProviderId
  name: string
  binary: string
  description: string
}> = [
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
  public detectLocalCliProviders(): AiCliProviderInfo[] {
    return CLI_PROVIDERS.map((p) => {
      const binaryPath = resolveBinary(p.binary)
      return {
        ...p,
        installed: !!binaryPath,
        binaryPath
      }
    })
  }

  public async listCliModels(providerId: AiCliProviderId): Promise<AiCliModelOption[]> {
    const fallbackByProvider: Record<AiCliProviderId, AiCliModelOption[]> = {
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

  public async runCliAgent(input: {
    providerId: AiCliProviderId
    prompt: string
    model?: string
    reasoningEffort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max'
  }): Promise<{ ok: boolean; text?: string; error?: string }> {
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
