<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from 'vue'
import { User, Folder, RotateCcw, ChevronDown, Check } from 'lucide-vue-next'

const props = defineProps<{
  sshUser: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'run-command', payload: { cmd: string; execute: boolean }): void
}>()

const STORAGE_OWNER_KEY = 'pullman_ssh_restore_chown_owner'
const PRESET_OWNERS = ['www-data:www-data', 'nginx:nginx', 'apache:apache', 'root:root']

function loadSavedOwner(): string {
  try {
    return localStorage.getItem(STORAGE_OWNER_KEY) || 'www-data:www-data'
  } catch {
    return 'www-data:www-data'
  }
}

const restoreOwner = ref(loadSavedOwner())
const ownerMenuOpen = ref(false)
const customOwnerInput = ref(restoreOwner.value)
const ownerMenuBtnRef = ref<HTMLElement | null>(null)
const ownerMenuRef = ref<HTMLElement | null>(null)
const customInputRef = ref<HTMLInputElement | null>(null)
const menuPos = ref({ top: 0, left: 0 })

function getSudoPrefix(): string {
  return props.sshUser === 'root' ? '' : 'sudo '
}

function chownUserFile(): void {
  if (props.disabled) return
  const user = props.sshUser || 'root'
  emit('run-command', {
    cmd: `${getSudoPrefix()}chown ${user} `,
    execute: false
  })
}

function chownUserFolder(): void {
  if (props.disabled) return
  const user = props.sshUser || 'root'
  emit('run-command', {
    cmd: `${getSudoPrefix()}chown -R ${user} .`,
    execute: true
  })
}

function restoreOwnerFile(): void {
  if (props.disabled) return
  const owner = restoreOwner.value.trim() || 'www-data:www-data'
  emit('run-command', {
    cmd: `${getSudoPrefix()}chown ${owner} `,
    execute: false
  })
}

function restoreOwnerFolder(): void {
  if (props.disabled) return
  const owner = restoreOwner.value.trim() || 'www-data:www-data'
  emit('run-command', {
    cmd: `${getSudoPrefix()}chown -R ${owner} .`,
    execute: true
  })
}

function setRestoreOwner(owner: string): void {
  const clean = owner.trim()
  if (!clean) return
  restoreOwner.value = clean
  customOwnerInput.value = clean
  try {
    localStorage.setItem(STORAGE_OWNER_KEY, clean)
  } catch {
    // ignore storage errors
  }
  ownerMenuOpen.value = false
}

async function toggleOwnerMenu(): Promise<void> {
  if (props.disabled) return
  if (ownerMenuOpen.value) {
    ownerMenuOpen.value = false
    return
  }
  customOwnerInput.value = restoreOwner.value
  if (ownerMenuBtnRef.value) {
    const rect = ownerMenuBtnRef.value.getBoundingClientRect()
    const maxLeft = Math.max(12, window.innerWidth - 240)
    menuPos.value = {
      top: rect.bottom + 6,
      left: Math.min(rect.left, maxLeft)
    }
  }
  ownerMenuOpen.value = true
  await nextTick()
  customInputRef.value?.focus()
}

function handleDocumentClick(e: MouseEvent): void {
  if (!ownerMenuOpen.value) return
  const target = e.target as Node
  if (ownerMenuRef.value?.contains(target) || ownerMenuBtnRef.value?.contains(target)) {
    return
  }
  ownerMenuOpen.value = false
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && ownerMenuOpen.value) {
    ownerMenuOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('click', handleDocumentClick)
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('click', handleDocumentClick)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="flex items-center space-x-1.5 shrink-0">
    <!-- Chown File to SSH User -->
    <button
      type="button"
      class="px-2.5 py-0.5 rounded-md border bg-[#202636] hover:bg-cyan-600/30 text-slate-300 hover:text-cyan-300 border-slate-700/50 transition-colors whitespace-nowrap flex items-center space-x-1 text-[11px]"
      :title="`${getSudoPrefix()}chown ${sshUser || 'root'} <file>`"
      :disabled="disabled"
      @click.stop="chownUserFile"
    >
      <User class="w-3 h-3 text-cyan-400" />
      <span>Chown {{ sshUser || 'user' }} (File)</span>
    </button>

    <!-- Chown Current Folder to SSH User -->
    <button
      type="button"
      class="px-2.5 py-0.5 rounded-md border bg-[#202636] hover:bg-cyan-600/30 text-slate-300 hover:text-cyan-300 border-slate-700/50 transition-colors whitespace-nowrap flex items-center space-x-1 text-[11px]"
      :title="`${getSudoPrefix()}chown -R ${sshUser || 'root'} .`"
      :disabled="disabled"
      @click.stop="chownUserFolder"
    >
      <Folder class="w-3 h-3 text-cyan-400" />
      <span>Chown {{ sshUser || 'user' }} (Folder)</span>
    </button>

    <!-- Restore Chown File -->
    <button
      type="button"
      class="px-2.5 py-0.5 rounded-md border bg-[#202636] hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border-slate-700/50 transition-colors whitespace-nowrap flex items-center space-x-1 text-[11px]"
      :title="`${getSudoPrefix()}chown ${restoreOwner} <file>`"
      :disabled="disabled"
      @click.stop="restoreOwnerFile"
    >
      <RotateCcw class="w-3 h-3 text-amber-400" />
      <span>Restore (File)</span>
    </button>

    <!-- Restore Chown Folder + Owner Selector -->
    <div class="flex items-center">
      <button
        type="button"
        class="px-2.5 py-0.5 rounded-l-md border bg-[#202636] hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border-slate-700/50 transition-colors whitespace-nowrap flex items-center space-x-1 text-[11px]"
        :title="`${getSudoPrefix()}chown -R ${restoreOwner} .`"
        :disabled="disabled"
        @click.stop="restoreOwnerFolder"
      >
        <Folder class="w-3 h-3 text-amber-400" />
        <span>Restore (Folder)</span>
      </button>
      <button
        ref="ownerMenuBtnRef"
        type="button"
        class="px-1.5 py-0.5 rounded-r-md border border-l-0 bg-[#202636] hover:bg-amber-500/20 text-slate-400 hover:text-amber-300 border-slate-700/50 transition-colors flex items-center self-stretch"
        :title="`Owner semula saat ini: ${restoreOwner} (Klik untuk ubah)`"
        :disabled="disabled"
        @click.stop="toggleOwnerMenu"
      >
        <ChevronDown class="w-3 h-3" />
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="ownerMenuOpen"
        ref="ownerMenuRef"
        :style="{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }"
        class="fixed z-[90] w-56 rounded-xl bg-[#1C202B] border border-[#2D3547] shadow-2xl p-2.5 text-xs text-slate-200 select-none"
        @click.stop
      >
        <div class="text-[10px] uppercase font-semibold tracking-wider text-slate-400 mb-1.5 px-1">
          Owner Semula
        </div>

        <div class="space-y-0.5 mb-2">
          <button
            v-for="preset in PRESET_OWNERS"
            :key="preset"
            type="button"
            class="w-full px-2 py-1 rounded-lg text-left font-mono text-[11px] flex items-center justify-between transition-colors"
            :class="
              restoreOwner === preset
                ? 'bg-blue-600/25 text-blue-300'
                : 'text-slate-300 hover:bg-[#252B3A] hover:text-white'
            "
            @click="setRestoreOwner(preset)"
          >
            <span>{{ preset }}</span>
            <Check v-if="restoreOwner === preset" class="w-3 h-3 text-blue-400" />
          </button>
        </div>

        <form
          class="flex items-center space-x-1.5 pt-1.5 border-t border-[#2D3547]"
          @submit.prevent="setRestoreOwner(customOwnerInput)"
        >
          <input
            ref="customInputRef"
            v-model="customOwnerInput"
            type="text"
            placeholder="user:group"
            class="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[#141720] border border-[#2D3547] text-[11px] font-mono text-white focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium transition-colors"
          >
            Set
          </button>
        </form>
      </div>
    </Teleport>
  </div>
</template>
