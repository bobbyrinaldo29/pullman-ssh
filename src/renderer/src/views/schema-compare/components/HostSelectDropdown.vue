<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { Server, Folder, ChevronDown, ChevronRight, Search, Check, X } from 'lucide-vue-next'
import type { HostItem } from '../../../types/connection'

const props = withDefaults(
  defineProps<{
    modelValue: number | null
    hosts: HostItem[]
    disabled?: boolean
  }>(),
  {
    disabled: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: number | null): void
}>()

const isOpen = ref(false)
const searchQuery = ref('')
const searchInputRef = ref<HTMLInputElement | null>(null)
const containerRef = ref<HTMLElement | null>(null)
const collapsedGroups = ref<Record<string, boolean>>({})

const selectedHost = computed(() => {
  if (props.modelValue === null) return null
  return props.hosts.find((h) => h.id === props.modelValue) || null
})

const triggerLabel = computed(() => {
  if (!selectedHost.value) return 'Direct / Localhost (127.0.0.1)'
  return `${selectedHost.value.name} (${selectedHost.value.ip})`
})

interface HostGroupSection {
  groupName: string
  hosts: HostItem[]
}

const groupedHosts = computed<HostGroupSection[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const groupsMap = new Map<string, HostItem[]>()
  const ungrouped: HostItem[] = []

  for (const host of props.hosts) {
    const grp = (host.group || '').trim()
    if (q) {
      const matchName = host.name.toLowerCase().includes(q)
      const matchIp = host.ip.toLowerCase().includes(q)
      const matchGrp = grp.toLowerCase().includes(q)
      if (!matchName && !matchIp && !matchGrp) continue
    }

    if (grp) {
      if (!groupsMap.has(grp)) groupsMap.set(grp, [])
      groupsMap.get(grp)!.push(host)
    } else {
      ungrouped.push(host)
    }
  }

  const sortedNames = Array.from(groupsMap.keys()).sort((a, b) => a.localeCompare(b))
  const sections: HostGroupSection[] = sortedNames.map((groupName) => ({
    groupName,
    hosts: groupsMap.get(groupName)!.slice().sort((a, b) => a.name.localeCompare(b.name))
  }))

  if (ungrouped.length > 0) {
    sections.push({
      groupName: 'Other / Ungrouped',
      hosts: ungrouped.slice().sort((a, b) => a.name.localeCompare(b.name))
    })
  }

  return sections
})

const showLocalhost = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return true
  return 'direct localhost 127.0.0.1'.includes(q)
})

function toggleGroup(groupName: string): void {
  collapsedGroups.value[groupName] = !collapsedGroups.value[groupName]
}

function isGroupExpanded(groupName: string): boolean {
  if (searchQuery.value.trim().length > 0) return true
  return !collapsedGroups.value[groupName]
}

function toggleDropdown(): void {
  if (props.disabled) return
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    searchQuery.value = ''
    nextTick(() => {
      searchInputRef.value?.focus()
    })
  }
}

function selectHost(hostId: number | null): void {
  emit('update:modelValue', hostId)
  isOpen.value = false
  searchQuery.value = ''
}

function handleEnter(): void {
  if (groupedHosts.value.length > 0 && groupedHosts.value[0].hosts.length > 0) {
    selectHost(groupedHosts.value[0].hosts[0].id)
  } else if (showLocalhost.value) {
    selectHost(null)
  }
}

function handleClickOutside(e: MouseEvent): void {
  const target = e.target as Node | null
  if (!target || !target.isConnected) return
  if (containerRef.value && !containerRef.value.contains(target)) {
    isOpen.value = false
  }
}

function handleKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && isOpen.value) {
    isOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('mousedown', handleClickOutside)
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('mousedown', handleClickOutside)
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <div ref="containerRef" class="relative w-full text-xs">
    <!-- Trigger Button -->
    <button
      type="button"
      :disabled="props.disabled"
      class="w-full px-2.5 py-1.5 rounded-lg bg-[#0F131C] border border-[#273245] hover:border-[#384660] text-left transition-colors flex items-center justify-between gap-2 focus:outline-none focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      :class="{ 'border-blue-500 ring-1 ring-blue-500/20': isOpen }"
      @click="toggleDropdown"
    >
      <div class="flex items-center space-x-2 min-w-0 flex-1">
        <Server class="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span class="text-slate-200 truncate font-medium">
          {{ triggerLabel }}
        </span>
      </div>

      <ChevronDown
        class="w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150"
        :class="{ 'rotate-180': isOpen }"
      />
    </button>

    <!-- Floating Grouped Dropdown -->
    <div
      v-if="isOpen"
      class="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[#141822] border border-[#2C374D] rounded-lg shadow-2xl shadow-black/60 flex flex-col overflow-hidden max-h-80"
    >
      <!-- Search Input Header -->
      <div class="p-2 border-b border-[#232D40] bg-[#181E2C] shrink-0">
        <div class="relative">
          <Search class="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            ref="searchInputRef"
            v-model="searchQuery"
            type="text"
            placeholder="Search host, IP, or group..."
            class="w-full pl-8 pr-7 py-1 rounded bg-[#0E121B] border border-[#273246] text-slate-200 text-xs font-mono focus:border-blue-500 focus:outline-none placeholder-slate-600"
            @keydown.enter.prevent="handleEnter"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-0.5 cursor-pointer"
            @click="searchQuery = ''"
          >
            <X class="w-3 h-3" />
          </button>
        </div>
      </div>

      <!-- Grouped Hosts List -->
      <div class="flex-1 overflow-y-auto max-h-60 text-xs divide-y divide-[#1D2536]">
        <!-- Direct / Localhost Option -->
        <button
          v-if="showLocalhost"
          type="button"
          class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
          :class="
            props.modelValue === null
              ? 'bg-blue-600/20 text-blue-300 font-semibold'
              : 'text-slate-300 hover:bg-[#1E2536] hover:text-white'
          "
          @click="selectHost(null)"
        >
          <div class="flex items-center space-x-2 min-w-0">
            <Server class="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span class="truncate">Direct / Localhost (127.0.0.1)</span>
          </div>
          <Check v-if="props.modelValue === null" class="w-3.5 h-3.5 text-blue-400 shrink-0" />
        </button>

        <!-- Group Sections -->
        <div v-for="section in groupedHosts" :key="section.groupName">
          <!-- Group Header -->
          <button
            type="button"
            class="w-full px-2.5 py-1.5 bg-[#181E2C] hover:bg-[#1E2536] flex items-center justify-between text-[11px] font-bold text-slate-300 transition-colors cursor-pointer sticky top-0 z-10"
            @click.stop="toggleGroup(section.groupName)"
          >
            <div class="flex items-center space-x-1.5 min-w-0">
              <ChevronDown v-if="isGroupExpanded(section.groupName)" class="w-3 h-3 text-slate-400 shrink-0" />
              <ChevronRight v-else class="w-3 h-3 text-slate-400 shrink-0" />
              <Folder class="w-3 h-3 text-amber-400 shrink-0" />
              <span class="truncate">{{ section.groupName }}</span>
            </div>
            <span class="px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-400 text-[10px] font-mono shrink-0">
              {{ section.hosts.length }}
            </span>
          </button>

          <!-- Hosts inside Group -->
          <div v-show="isGroupExpanded(section.groupName)" class="divide-y divide-[#1B2232]">
            <button
              v-for="h in section.hosts"
              :key="h.id"
              type="button"
              class="w-full pl-7 pr-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
              :class="
                props.modelValue === h.id
                  ? 'bg-blue-600/20 text-blue-300 font-semibold'
                  : 'text-slate-300 hover:bg-[#1E2536] hover:text-white'
              "
              @click="selectHost(h.id)"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center space-x-1.5">
                  <span class="truncate">{{ h.name }}</span>
                  <span
                    v-if="h.isProduction"
                    class="px-1 py-0 rounded text-[9px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0"
                  >
                    PROD
                  </span>
                </div>
                <div class="text-[10px] font-mono text-slate-500 truncate">{{ h.ip }}</div>
              </div>
              <Check v-if="props.modelValue === h.id" class="w-3.5 h-3.5 text-blue-400 shrink-0" />
            </button>
          </div>
        </div>

        <!-- Empty Search State -->
        <div
          v-if="!showLocalhost && groupedHosts.length === 0"
          class="py-6 px-3 text-center text-slate-500 text-xs"
        >
          No servers match "{{ searchQuery }}"
        </div>
      </div>
    </div>
  </div>
</template>
