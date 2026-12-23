<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { Server, Shield, Heart, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-vue-next'

declare const __APP_VERSION__: string

const UPDATE_CHECK_KEY = 'pullman_last_update_check'
const UPDATE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000
const RELEASES_API_URL = 'https://api.github.com/repos/bobbyrinaldo29/pullman-ssh/releases/latest'

const isCheckingUpdate = ref(false)
const updateMessage = ref('')
const updateAvailable = ref(false)

const appInfo = {
  name: 'Pullman SSH Client & Database Workbench',
  version: __APP_VERSION__,
  electron: '30.0.0',
  chromium: '124.0.6367.243',
  node: '20.12.2',
  v8: '12.4.254.20-electron.0',
  os: navigator.userAgent.includes('Mac') ? 'macOS' : 'Windows x64'
}

function compareVersions(latest: string, current: string): boolean {
  const latestParts = latest.replace(/^v/, '').split('.').map(Number)
  const currentParts = current.replace(/^v/, '').split('.').map(Number)
  for (let i = 0; i < Math.max(latestParts.length, currentParts.length); i++) {
    if ((latestParts[i] || 0) !== (currentParts[i] || 0)) {
      return (latestParts[i] || 0) > (currentParts[i] || 0)
    }
  }
  return false
}

async function checkForUpdates(silent = false): Promise<void> {
  if (isCheckingUpdate.value) return
  isCheckingUpdate.value = true
  if (!silent) updateMessage.value = ''
  try {
    const response = await fetch(RELEASES_API_URL, { headers: { Accept: 'application/vnd.github+json' } })
    if (!response.ok) throw new Error(`Update check failed (${response.status})`)
    const release = (await response.json()) as { tag_name?: string; html_url?: string }
    const latestVersion = release.tag_name || ''
    updateAvailable.value = compareVersions(latestVersion, appInfo.version)
    updateMessage.value = updateAvailable.value
      ? `Update ${latestVersion} is available.`
      : `You are using the latest version (${appInfo.version}).`
    if (updateAvailable.value && release.html_url) {
      window.open(release.html_url, '_blank')
    }
    localStorage.setItem(UPDATE_CHECK_KEY, String(Date.now()))
  } catch (err: unknown) {
    if (!silent) updateMessage.value = err instanceof Error ? err.message : String(err)
  } finally {
    isCheckingUpdate.value = false
  }
}

onMounted(() => {
  const lastCheck = Number(localStorage.getItem(UPDATE_CHECK_KEY) || 0)
  if (Date.now() - lastCheck >= UPDATE_INTERVAL_MS) {
    checkForUpdates(true)
  }
})
</script>

<template>
  <div class="space-y-6 text-xs text-slate-200">
    <!-- Hero / App Header -->
    <div class="p-6 rounded-xl bg-gradient-to-br from-[#1E2536] to-[#141822] border border-[#2B3245] flex items-center space-x-4">
      <div class="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20 shrink-0">
        <Server class="w-7 h-7" />
      </div>
      <div>
        <h2 class="text-base font-bold text-white tracking-tight">{{ appInfo.name }}</h2>
        <div class="flex items-center space-x-2 mt-1">
          <span class="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 font-mono text-[11px] font-semibold">
            v{{ appInfo.version }}
          </span>
          <span class="text-slate-400 text-[11px]">Production Release</span>
        </div>
      </div>
    </div>

    <!-- Software Environment & Runtime -->
    <div class="space-y-3">
      <h3 class="text-xs font-semibold text-white uppercase tracking-wider text-slate-400">
        System & Runtime Stack
      </h3>

      <div class="p-4 rounded-lg bg-[#1D222E] border border-[#2B3245] space-y-2.5">
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div class="p-2.5 rounded-lg bg-[#161B26] border border-[#252C3D]">
            <div class="text-[10px] text-slate-400">Electron</div>
            <div class="text-xs font-mono font-semibold text-slate-200 mt-0.5">{{ appInfo.electron }}</div>
          </div>
          <div class="p-2.5 rounded-lg bg-[#161B26] border border-[#252C3D]">
            <div class="text-[10px] text-slate-400">Chromium</div>
            <div class="text-xs font-mono font-semibold text-slate-200 mt-0.5">{{ appInfo.chromium }}</div>
          </div>
          <div class="p-2.5 rounded-lg bg-[#161B26] border border-[#252C3D]">
            <div class="text-[10px] text-slate-400">Node.js</div>
            <div class="text-xs font-mono font-semibold text-slate-200 mt-0.5">{{ appInfo.node }}</div>
          </div>
          <div class="p-2.5 rounded-lg bg-[#161B26] border border-[#252C3D]">
            <div class="text-[10px] text-slate-400">Platform</div>
            <div class="text-xs font-mono font-semibold text-slate-200 mt-0.5">{{ appInfo.os }}</div>
          </div>
          <div class="p-2.5 rounded-lg bg-[#161B26] border border-[#252C3D]">
            <div class="text-[10px] text-slate-400">Frontend Engine</div>
            <div class="text-xs font-mono font-semibold text-slate-200 mt-0.5">Vue 3 + Monaco</div>
          </div>
          <div class="p-2.5 rounded-lg bg-[#161B26] border border-[#252C3D]">
            <div class="text-[10px] text-slate-400">Terminal Core</div>
            <div class="text-xs font-mono font-semibold text-slate-200 mt-0.5">Xterm.js 5.5.0</div>
          </div>
        </div>
      </div>
    </div>

    <div class="p-4 rounded-lg bg-[#1D222E] border border-[#2B3245] flex items-center justify-between gap-3">
      <div class="flex items-center space-x-2 text-slate-300 text-xs">
        <CheckCircle2 v-if="!updateAvailable && updateMessage" class="w-4 h-4 text-emerald-400" />
        <AlertCircle v-else-if="updateAvailable" class="w-4 h-4 text-amber-400" />
        <span>{{ updateMessage || 'Check whether a newer version is available.' }}</span>
      </div>
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1.5 shrink-0"
        :disabled="isCheckingUpdate"
        @click="checkForUpdates()"
      >
        <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isCheckingUpdate }" />
        <span>{{ isCheckingUpdate ? 'Checking...' : 'Check for Updates' }}</span>
      </button>
    </div>

    <!-- Security & License -->
    <div class="p-4 rounded-lg bg-[#1D222E] border border-[#2B3245] flex items-center justify-between text-slate-400 text-[11px]">
      <div class="flex items-center space-x-2">
        <Shield class="w-4 h-4 text-emerald-400" />
        <span>End-to-end encrypted credential storage using OS native keychain</span>
      </div>
      <div class="flex items-center space-x-1 text-slate-500">
        <span>Crafted with</span>
        <Heart class="w-3 h-3 text-rose-500 fill-rose-500" />
      </div>
    </div>
  </div>
</template>
