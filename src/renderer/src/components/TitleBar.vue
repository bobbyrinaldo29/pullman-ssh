<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import {
  Cloud,
  BookOpen,
  GitBranch,
  History,
  Bot,
  Sparkles,
  Settings,
  Minus,
  Square,
  Copy,
  X,
  Server,
  FolderSync,
  Code,
  FolderKanban,
  ChevronsRight,
  Terminal,
  Zap,
  GitCompare
} from 'lucide-vue-next'
import { useAppUpdate } from '../composables/useAppUpdate'
import NetworkStatusNotifier from './NetworkStatusNotifier.vue'

const props = withDefaults(
  defineProps<{
    currentView?: string
    isSidebarCollapsed?: boolean
    redmineUnreadCount?: number
    redmineMonitoringActive?: boolean
  }>(),
  {
    currentView: 'hosts',
    isSidebarCollapsed: false,
    redmineUnreadCount: 0,
    redmineMonitoringActive: false
  }
)

const emit = defineEmits<{
  (e: 'toggle-sidebar'): void
  (e: 'open-hosts'): void
  (e: 'open-ssh'): void
  (e: 'new-connection'): void
  (e: 'new-query'): void
  (e: 'open-pull-blast'): void
  (e: 'open-sftp'): void
  (e: 'open-editor'): void
  (e: 'open-redmine'): void
  (e: 'data-transfer'): void
  (e: 'driver-manager'): void
  (e: 'plugin-center'): void
  (e: 'open-settings'): void
  (e: 'toggle-theme'): void
  (e: 'open-history'): void
  (e: 'open-git'): void
  (e: 'open-schema-compare'): void
}>()

const isMac = ref(true)
const isMaximized = ref(false)
let cleanupMaximizeListener: (() => void) | null = null

const {
  isCheckingUpdate,
  updateAvailable,
  latestVersion,
  checkForUpdates,
  openUpdatePage,
  initBackgroundUpdateCheck,
  stopBackgroundUpdateCheck
} = useAppUpdate()

function handleUpdateButtonClick(): void {
  if (updateAvailable.value) {
    openUpdatePage()
  } else {
    void checkForUpdates(false)
  }
}

function handleSftpClick(): void {
  emit('open-sftp')
  emit('data-transfer')
}

onMounted(async () => {
  initBackgroundUpdateCheck()

  if (window.api?.platform) {
    isMac.value = window.api.platform === 'darwin'
  }

  if (window.api?.isWindowMaximized) {
    try {
      isMaximized.value = await window.api.isWindowMaximized()
    } catch {
      // ignore
    }
  }

  if (window.api?.onMaximizeChanged) {
    cleanupMaximizeListener = window.api.onMaximizeChanged((max) => {
      isMaximized.value = max
    })
  }
})

onUnmounted(() => {
  stopBackgroundUpdateCheck()
  if (cleanupMaximizeListener) {
    cleanupMaximizeListener()
  }
})

function handleMinimize(): void {
  window.api?.minimizeWindow?.()
}

function handleMaximize(): void {
  window.api?.maximizeWindow?.()
}

function handleClose(): void {
  window.api?.closeWindow?.()
}
</script>

<template>
  <header
    class="app-drag h-10 shrink-0 w-full bg-[#20242F] border-b border-[#293040] flex items-center justify-between select-none z-50 text-[12px] relative"
    :class="isMac ? 'px-3' : 'pl-3 pr-0'"
  >
    <!-- Left Section: Traffic Light Padding on macOS / App Icon on Windows -->
    <div class="flex items-center space-x-1" :class="isMac ? 'pl-[70px]' : 'pl-0'">
      <!-- Show Sidebar Toggle Button when sidebar is collapsed -->
      <button
        v-if="props.isSidebarCollapsed"
        type="button"
        title="Show Sidebar (⌘B / Ctrl+B)"
        class="app-no-drag flex items-center justify-center p-1.5 rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors mr-0.5"
        @click="emit('toggle-sidebar')"
      >
        <ChevronsRight class="w-3.5 h-3.5" />
      </button>

      <!-- Windows App Icon Branding -->
      <div
        v-if="!isMac"
        class="flex items-center space-x-2 mr-2 app-no-drag cursor-pointer"
        @click="emit('open-hosts')"
      >
        <div
          class="w-5 h-5 rounded bg-blue-600 flex items-center justify-center text-white shadow-sm"
        >
          <Server class="w-3.5 h-3.5" />
        </div>
        <span class="text-xs font-semibold text-white tracking-wide">DO.MBA</span>
      </div>

      <!-- Button: Connections -->
      <button
        type="button"
        class="app-no-drag flex items-center space-x-1.5 px-2.5 py-1 rounded text-[#C2C9D6] hover:text-white hover:bg-[#2C3345] transition-colors"
        :class="{ 'bg-[#2C3345] text-white': props.currentView === 'hosts' }"
        @click="emit('open-hosts')"
      >
        <Server class="w-3.5 h-3.5 text-blue-400" />
        <span>Connections</span>
      </button>

      <!-- Button: SSH -->
      <button
        type="button"
        class="app-no-drag flex items-center space-x-1.5 px-2.5 py-1 rounded text-[#C2C9D6] hover:text-white hover:bg-[#2C3345] transition-colors"
        :class="{ 'bg-[#2C3345] text-white': props.currentView === 'ssh' }"
        @click="emit('open-ssh')"
      >
        <Terminal class="w-3.5 h-3.5 text-cyan-400" />
        <span>SSH</span>
      </button>

      <!-- Button: SFTP (FileZilla Mode) -->
      <button
        type="button"
        class="app-no-drag flex items-center space-x-1.5 px-2.5 py-1 rounded text-[#C2C9D6] hover:text-white hover:bg-[#2C3345] transition-colors"
        :class="{ 'bg-[#2C3345] text-white': props.currentView === 'sftp' }"
        @click="handleSftpClick"
      >
        <FolderSync class="w-3.5 h-3.5 text-[#34D399]" />
        <span>SFTP</span>
      </button>

      <!-- Button: Text Editor (VS Code Mode) -->
      <button
        type="button"
        class="app-no-drag flex items-center space-x-1.5 px-2.5 py-1 rounded text-[#C2C9D6] hover:text-white hover:bg-[#2C3345] transition-colors"
        :class="{ 'bg-[#2C3345] text-white': props.currentView === 'editor' }"
        @click="emit('open-editor')"
      >
        <Code class="w-3.5 h-3.5 text-sky-400" />
        <span>Text Editor</span>
      </button>

      <!-- Button: Redmine -->
      <button
        type="button"
        class="app-no-drag relative flex items-center space-x-1.5 px-2.5 py-1 rounded text-[#C2C9D6] hover:text-white hover:bg-[#2C3345] transition-colors"
        :class="{ 'bg-[#2C3345] text-white': props.currentView === 'redmine' }"
        @click="emit('open-redmine')"
      >
        <div class="relative flex items-center">
          <FolderKanban class="w-3.5 h-3.5 text-rose-400" />
          <span
            v-if="props.redmineMonitoringActive && props.redmineUnreadCount === 0"
            class="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400 ring-1 ring-[#20242F]"
            title="Redmine change monitoring active"
          ></span>
        </div>
        <span>Redmine</span>
        <span
          v-if="props.redmineUnreadCount > 0"
          class="px-1.5 py-0 rounded-full bg-[#e11d48] text-white text-[9px] font-bold leading-tight font-mono"
        >
          {{ props.redmineUnreadCount > 99 ? '99+' : props.redmineUnreadCount }}
        </span>
      </button>

      <!-- Button: Pull Blast (Multi-server Git Pull) -->
      <button
        type="button"
        class="app-no-drag flex items-center space-x-1.5 px-2.5 py-1 rounded text-[#C2C9D6] hover:text-white hover:bg-[#2C3345] transition-colors"
        :class="{ 'bg-[#2C3345] text-white': props.currentView === 'pull-blast' || props.currentView === 'query' }"
        title="Pull Blast: Multi-server Git Pull"
        @click="emit('open-pull-blast')"
      >
        <Zap class="w-3.5 h-3.5 text-amber-400 fill-amber-400/20" />
        <span class="font-medium">Pull Blast</span>
      </button>

      <!-- Button: Compare Schemas (Database & Table Column Diff) -->
      <button
        type="button"
        class="app-no-drag flex items-center space-x-1.5 px-2.5 py-1 rounded text-[#C2C9D6] hover:text-white hover:bg-[#2C3345] transition-colors"
        :class="{ 'bg-[#2C3345] text-white': props.currentView === 'schema-compare' }"
        title="Compare Schemas: Database & Table Column Diff"
        @click="emit('open-schema-compare')"
      >
        <GitCompare class="w-3.5 h-3.5 text-indigo-400" />
        <span class="font-medium">Compare Schemas</span>
      </button>
    </div>

    <!-- Right Section: Utility Icons + Windows Window Controls (if on Windows) -->
    <div class="flex items-center h-full">
      <!-- Group of Action Icons -->
      <div class="flex items-center space-x-0.5" :class="isMac ? 'pr-1' : 'pr-2'">
        <!-- Network Status & Latency Indicator -->
        <NetworkStatusNotifier class="mr-1" />

        <!-- Cloud Sync / Update Check -->
        <button
          type="button"
          :title="updateAvailable ? `Update available (${latestVersion})` : 'Check Updates / Cloud Sync'"
          :disabled="isCheckingUpdate"
          class="app-no-drag h-7 flex items-center justify-center transition-colors disabled:opacity-50"
          :class="
            updateAvailable
              ? 'px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-[11px] space-x-1.5 shadow-sm'
              : 'w-7 rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345]'
          "
          @click="handleUpdateButtonClick"
        >
          <Cloud class="w-3.5 h-3.5" :class="{ 'animate-pulse': isCheckingUpdate }" />
          <span v-if="updateAvailable">Update</span>
        </button>

        <!-- Bookmark / Documentation -->
        <button
          type="button"
          title="Quick Reference & Guide"
          class="app-no-drag w-7 h-7 flex items-center justify-center rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors"
        >
          <BookOpen class="w-3.5 h-3.5" />
        </button>

        <!-- Git Branch / Graph -->
        <button
          type="button"
          title="Git Graph & Commits"
          class="app-no-drag w-7 h-7 flex items-center justify-center rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors"
          @click="emit('open-git')"
        >
          <GitBranch class="w-3.5 h-3.5" />
        </button>

        <!-- History / Console -->
        <button
          type="button"
          title="Execution & Terminal History"
          class="app-no-drag w-7 h-7 flex items-center justify-center rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors"
          @click="emit('open-history')"
        >
          <History class="w-3.5 h-3.5" />
        </button>

        <!-- Bot / Automation -->
        <button
          type="button"
          title="AI Assistant & Script Automation"
          class="app-no-drag w-7 h-7 flex items-center justify-center rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors"
        >
          <Bot class="w-3.5 h-3.5" />
        </button>

        <!-- Theme Mode Toggle -->
        <button
          type="button"
          title="Toggle Theme"
          class="app-no-drag w-7 h-7 flex items-center justify-center rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors"
          @click="emit('toggle-theme')"
        >
          <Sparkles class="w-3.5 h-3.5" />
        </button>

        <!-- Settings -->
        <button
          type="button"
          title="Settings"
          class="app-no-drag w-7 h-7 flex items-center justify-center rounded text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors"
          :class="{ 'bg-[#2C3345] text-white': props.currentView === 'settings' }"
          @click="emit('open-settings')"
        >
          <Settings class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Windows Window Controls (Minimize, Maximize/Restore, Close) -->
      <div v-if="!isMac" class="flex items-center h-full border-l border-[#293040]">
        <!-- Minimize Button -->
        <button
          type="button"
          title="Minimize"
          class="app-no-drag w-11 h-full flex items-center justify-center text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors focus:outline-none"
          @click="handleMinimize"
        >
          <Minus class="w-3.5 h-3.5" />
        </button>

        <!-- Maximize / Restore Button -->
        <button
          type="button"
          :title="isMaximized ? 'Restore Down' : 'Maximize'"
          class="app-no-drag w-11 h-full flex items-center justify-center text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] transition-colors focus:outline-none"
          @click="handleMaximize"
        >
          <Copy v-if="isMaximized" class="w-3 h-3 rotate-90" />
          <Square v-else class="w-3 h-3" />
        </button>

        <!-- Close Button (Classic Windows Crimson Red on hover) -->
        <button
          type="button"
          title="Close"
          class="app-no-drag w-11 h-full flex items-center justify-center text-[#9CA5B8] hover:text-white hover:bg-[#E81123] transition-colors focus:outline-none"
          @click="handleClose"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </header>
</template>
