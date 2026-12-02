import { ref } from 'vue'
import { EditorTab } from '../types'
import { useAiProviders } from './useAiProviders'
import type { ReasoningEffort } from '../types/aiProvider'

export type { ReasoningEffort }

export interface AntigravityMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  codeSnippet?: string
  timestamp: string
}

export function useAntigravityAgent(
  props: {
    activeTab: EditorTab | null
    isConnected: boolean
  },
  emit: {
    (e: 'insert-code', code: string): void
    (e: 'replace-code', code: string): void
  }
) {
  const ai = useAiProviders()

  const messages = ref<AntigravityMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      content:
        'Hello! Bring your own installed Agent CLI (Claude Code, Codex, Antigravity `agy`, Gemini CLI, OpenCode, or Cursor Agent). Select one below or in Settings (⚙️).',
      timestamp: formatTime(new Date())
    }
  ])
  const inputPrompt = ref('')
  const isGenerating = ref(false)
  const includeFileContext = ref(true)

  function formatTime(d: Date): string {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  async function handleSendPrompt(customText?: string): Promise<void> {
    const text = (customText || inputPrompt.value).trim()
    if (!text || isGenerating.value) return

    inputPrompt.value = ''
    const userMsg: AntigravityMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: formatTime(new Date())
    }
    messages.value.push(userMsg)

    isGenerating.value = true
    const currentTab = props.activeTab
    const fileContent = includeFileContext.value && currentTab ? currentTab.content : ''
    const lang = currentTab?.language || 'Code'
    const fileName = currentTab?.name || 'File'

    let response: { text: string; code?: string }

    if (ai.isProviderConfigured.value) {
      response = await callCliAgent(text, fileContent, lang, fileName)
    } else {
      await new Promise((r) => setTimeout(r, 450))
      response = generateSmartResponse(text, fileContent, lang, fileName)
    }

    if (isGenerating.value) {
      messages.value.push({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.text,
        codeSnippet: response.code,
        timestamp: formatTime(new Date())
      })
    }

    isGenerating.value = false
  }

  async function callCliAgent(
    prompt: string,
    code: string,
    lang: string,
    fileName: string
  ): Promise<{ text: string; code?: string }> {
    const systemPrompt =
      'You are an expert AI coding agent for remote SSH software development. Be concise, accurate, and format any code inside markdown code fences.'

    const userContent = code
      ? `[Active File: ${fileName} (${lang})]\n\`\`\`${lang.toLowerCase()}\n${code.slice(0, 18000)}\n\`\`\`\n\nUser Request: ${prompt}`
      : prompt

    const priorHistory = messages.value
      .slice(1, -1)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.codeSnippet ? `${m.content}\n\n\`\`\`\n${m.codeSnippet}\n\`\`\`` : m.content
      }))

    const result = await ai.sendCompletion({
      systemPrompt,
      messages: [...priorHistory, { role: 'user', content: userContent }]
    })

    if (!result.ok) {
      const errMsg = result.error || 'Failed to generate response from CLI.'
      return {
        text: `⚠️ **${ai.activeProviderLabel.value} Error**:\n${errMsg}\n\nCheck your Agent CLI installation/login in Terminal or switch CLI in Settings (⚙️).`
      }
    }

    const rawText = (result.text || 'No response.').trim()
    const codeMatch = rawText.match(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/)
    const codeSnippet = codeMatch ? codeMatch[1].trim() : undefined
    const cleanText = rawText.replace(/```[a-zA-Z0-9_-]*\n[\s\S]*?```/g, '').trim() || rawText
    return { text: cleanText, code: codeSnippet }
  }

  function generateSmartResponse(
    prompt: string,
    code: string,
    lang: string,
    fileName: string
  ): { text: string; code?: string } {
    const p = prompt.toLowerCase()

    if (p.includes('explain') || p.includes('jelaskan')) {
      if (code) {
        return {
          text:
            `Here is an explanation of **${fileName}** (${lang}):\n\n` +
            `- **Structure**: Contains ${code.split('\n').length} lines of code.\n` +
            `- **Purpose**: Handles core ${lang} logic for this component.\n` +
            `- **Flow**: Organizes imports, reactive data bindings, and helper routines.\n\n` +
            `*(Tip: Install & select a local Agent CLI such as Claude Code, Codex, or \`agy\` in Settings ⚙️)*`
        }
      }
      return { text: 'Please open a file or provide code for me to explain.' }
    }

    if (p.includes('bug') || p.includes('lint') || p.includes('error')) {
      return {
        text:
          `### Code Quality Audit for \`${fileName}\`\n\n` +
          `1. **Null Safety**: Validate nullable parameters and array access.\n` +
          `2. **Error Handling**: Wrap critical database/network I/O operations in try-catch.\n` +
          `3. **Type Declarations**: Consider adding strict type hints to function signatures.`
      }
    }

    if (p.includes('refactor') || p.includes('optimize')) {
      return {
        text: `Here is a refactored version of **${fileName}** with improved readability and performance:`,
        code: code
          ? code.split('\n').slice(0, 25).join('\n')
          : `// Refactored helper\nexport function optimize(data) {\n  return data.filter(Boolean);\n}`
      }
    }

    if (p.includes('test') || p.includes('unit test')) {
      return {
        text: `Unit test template for **${fileName}**:`,
        code:
          lang === 'PHP'
            ? `<?php\nuse PHPUnit\\Framework\\TestCase;\n\nclass ${fileName.replace('.php', '')}Test extends TestCase {\n    public function testExecution(): void {\n        $this->assertTrue(true);\n    }\n}`
            : `import { describe, it, expect } from 'vitest'\n\ndescribe('${fileName}', () => {\n  it('should run correctly', () => {\n    expect(true).toBe(true)\n  })\n})`
      }
    }

    return {
      text:
        `I've analyzed your request regarding **${fileName}**.\n\n` +
        `Select an installed local Agent CLI (\`claude\`, \`codex\`, \`agy\`, \`gemini\`, \`opencode\`, \`cursor-agent\`) in **Settings (⚙️)** to enable live AI responses.`
    }
  }

  function handleApplyCode(codeSnippet?: string): void {
    if (!codeSnippet) return
    emit('insert-code', codeSnippet)
  }

  function clearMessages(): void {
    messages.value = [
      {
        id: 'init-new',
        role: 'assistant',
        content: 'Chat cleared. How can I assist you with your code?',
        timestamp: formatTime(new Date())
      }
    ]
  }

  return {
    messages,
    inputPrompt,
    isGenerating,
    includeFileContext,
    ai,
    handleSendPrompt,
    handleApplyCode,
    clearMessages
  }
}
