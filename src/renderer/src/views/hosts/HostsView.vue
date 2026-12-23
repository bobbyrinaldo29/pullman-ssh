<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import {
  Server,
  Filter,
  Search,
  X,
  RefreshCw,
  Trash2,
  Pencil,
  Database,
  Terminal,
  FolderSync,
  Code2,
  Folder,
  CheckSquare,
  LoaderCircle,
  Wifi
} from 'lucide-vue-next'
import { HostItem } from '../../types/connection'
import ProdBadge from '../../components/ProdBadge.vue'
import HostsBulkEditModal from './components/HostsBulkEditModal.vue'
import { useActiveConnections } from '../../composables/useActiveConnections'

const props = defineProps<{
  hostsList: HostItem[]
  filteredHosts: HostItem[]
  availableFilterGroups: string[]
  hasUngroupedHosts: boolean
  selectedGroupFilter: string
  searchQuery: string
  isLoading: boolean
  appVersion: string
}>()

const emit = defineEmits<{
  (e: 'update:selectedGroupFilter', val: string): void
  (e: 'update:searchQuery', val: string): void
  (e: 'reload'): void
  (e: 'open-terminal', host: HostItem): void
  (e: 'open-sftp', hostId: number): void
  (e: 'open-editor', host: HostItem): void
  (e: 'edit-host', host: HostItem): void
  (e: 'delete-host', hostId: number): void
  (e: 'bulk-update', payload: { hostIds: number[]; updates: Record<string, unknown> }): void
  (e: 'bulk-delete', hostIds: number[]): void
}>()

interface TestResult {
  success: boolean
  message: string
}

const testResults = ref<Record<number, TestResult>>({})
const testingHostIds = ref<Set<number>>(new Set())
const isTestingAll = ref(false)

async function testHost(host: HostItem): Promise<void> {
  if (!window.api?.testConnection || testingHostIds.value.has(host.id)) return
  testingHostIds.value.add(host.id)
  try {
    const result = await window.api.testConnection({
      type: 'ssh',
      host: host.ip,
      port: Number(host.port) || 22,
      user: host.user || 'root',
      password: host.password || ''
    })
    testResults.value[host.id] = result
  } catch (err: unknown) {
    testResults.value[host.id] = {
      success: false,
      message: err instanceof Error ? err.message : String(err)
    }
  } finally {
    testingHostIds.value.delete(host.id)
  }
}

async function testSelectedConnections(): Promise<void> {
  const hosts = props.hostsList.filter((host) => selectedHostIds.value.has(host.id))
  if (hosts.length === 0) return
  await Promise.all(hosts.map((host) => testHost(host)))
}

async function testAllConnections(): Promise<void> {
  if (isTestingAll.value) return
  isTestingAll.value = true
  try {
    await Promise.all(props.hostsList.map((host) => testHost(host)))
  } finally {
    isTestingAll.value = false
  }
}

// Multi-Selection State
const { activeConnectedHostIds } = useActiveConnections()
const selectedHostIds = ref<Set<number>>(new Set())
const showBulkEditModal = ref(false)

watch(
  () => props.filteredHosts,
  (hosts) => {
    const visibleIds = new Set(hosts.map((h) => h.id))
    for (const id of Array.from(selectedHostIds.value)) {
      if (!visibleIds.has(id)) {
        selectedHostIds.value.delete(id)
      }
    }
    if (selectedHostIds.value.size === 0) {
      showBulkEditModal.value = false
    }
  }
)

const isAllSelected = computed(() => {
  if (props.filteredHosts.length === 0) return false
  return props.filteredHosts.every((h) => selectedHostIds.value.has(h.id))
})

const isSomeSelected = computed(() => {
  return selectedHostIds.value.size > 0 && !isAllSelected.value
})

function toggleSelectAll(): void {
  if (isAllSelected.value) {
    selectedHostIds.value.clear()
  } else {
    for (const h of props.filteredHosts) {
      selectedHostIds.value.add(h.id)
    }
  }
}

function toggleSelectHost(id: number): void {
  if (selectedHostIds.value.has(id)) {
    selectedHostIds.value.delete(id)
  } else {
    selectedHostIds.value.add(id)
  }
}

function handleApplyBulkEdit(updates: Record<string, unknown>): void {
  emit('bulk-update', {
    hostIds: Array.from(selectedHostIds.value),
    updates
  })
  selectedHostIds.value.clear()
  showBulkEditModal.value = false
}

function handleBulkDelete(): void {
  if (selectedHostIds.value.size === 0) return
  emit('bulk-delete', Array.from(selectedHostIds.value))
  selectedHostIds.value.clear()
}
</script>

<template>
  <div class="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#171A21]">
    <!-- Group Filter & Search Action Bar -->
    <div
      class="h-10 bg-[#1C202B] border-b border-[#282F3E] px-4 flex items-center justify-between text-xs gap-2 overflow-x-auto shrink-0 select-none"
    >
      <!-- Left: Group Filter Selector -->
      <div class="flex items-center space-x-2.5 shrink-0">
        <div class="flex items-center space-x-1.5 text-[#8E99AF]">
          <Filter class="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span class="font-medium text-slate-300">Group:</span>
        </div>

        <!-- Group Select Dropdown -->
        <select
          :value="selectedGroupFilter"
          class="bg-[#161922] border border-[#2D3547] text-white rounded-md px-3 py-1 text-xs focus:outline-none focus:border-blue-500 cursor-pointer font-medium"
          @change="emit('update:selectedGroupFilter', ($event.target as HTMLSelectElement).value)"
        >
          <option value="ALL">All Groups ({{ hostsList.length }})</option>
          <option v-for="g in availableFilterGroups" :key="g" :value="g">
            {{ g }} ({{ hostsList.filter((h) => h.group === g).length }})
          </option>
          <option v-if="hasUngroupedHosts" value="__UNGROUPED__">
            Ungrouped ({{ hostsList.filter((h) => !h.group || h.group.trim() === '').length }})
          </option>
        </select>

        <!-- Counter Badge -->
        <span class="text-[#64748B] text-[11px] hidden md:inline">
          Showing {{ filteredHosts.length }} of {{ hostsList.length }} host{{
            hostsList.length === 1 ? '' : 's'
          }}
        </span>
      </div>

      <!-- Right: Search Input + Refresh Button -->
      <div class="flex items-center space-x-2 shrink-0">
        <div class="relative flex items-center">
          <Search class="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 pointer-events-none" />
          <input
            :value="searchQuery"
            type="text"
            placeholder="Search connections..."
            class="bg-[#161922] border border-[#2D3547] rounded-md pl-8 pr-3 py-1 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-blue-500 w-36 sm:w-48 transition-colors"
            @input="emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="absolute right-2 text-slate-500 hover:text-white"
            @click="emit('update:searchQuery', '')"
          >
            <X class="w-3 h-3" />
          </button>
        </div>

        <button
          type="button"
          class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs transition-colors shadow-sm flex items-center space-x-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="isTestingAll || hostsList.length === 0"
          @click="testAllConnections"
        >
          <LoaderCircle v-if="isTestingAll" class="w-3.5 h-3.5 animate-spin" />
          <Wifi v-else class="w-3.5 h-3.5" />
          <span>Test All Connections</span>
        </button>

        <button
          type="button"
          class="p-1.5 text-[#9CA5B8] hover:text-white hover:bg-[#2C3345] rounded-lg transition-colors"
          title="Reload Connections"
          @click="emit('reload')"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isLoading }" />
        </button>
      </div>
    </div>

    <!-- Bulk Action Toolbar (Shown strictly when 1 or more checkboxes are checked) -->
    <div v-if="selectedHostIds.size > 0" class="px-4 pt-3 shrink-0 select-none">
      <div
        class="h-10 bg-[#18233C] border border-blue-500/40 rounded-lg px-3.5 flex items-center justify-between text-xs shadow-sm"
      >
        <div class="flex items-center space-x-2.5">
          <CheckSquare class="w-4 h-4 text-blue-400 shrink-0" />
          <span class="text-blue-100 font-medium">
            {{ selectedHostIds.size }} connection{{ selectedHostIds.size > 1 ? 's' : '' }} selected
          </span>
        </div>

        <div class="flex items-center space-x-2">
           <button
             type="button"
             class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
             :disabled="testingHostIds.size > 0"
             @click="testSelectedConnections"
           >
             <LoaderCircle v-if="testingHostIds.size > 0" class="w-3.5 h-3.5 animate-spin" />
             <Wifi v-else class="w-3.5 h-3.5" />
             <span>Test Connection</span>
           </button>

           <button
             type="button"
             class="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs transition-colors shadow-sm flex items-center space-x-1.5 cursor-pointer"
             @click="showBulkEditModal = true"
          >
            <Pencil class="w-3.5 h-3.5" />
            <span>Bulk Edit</span>
          </button>

          <button
            type="button"
            class="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-medium transition-colors flex items-center space-x-1.5 cursor-pointer"
            @click="handleBulkDelete"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span>Delete Selected</span>
          </button>

          <button
            type="button"
            class="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700/50 rounded-lg transition-colors cursor-pointer"
            title="Deselect All"
            @click="selectedHostIds.clear()"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Main Content Area: Hosts Table Preview -->
    <div
      class="flex-1 overflow-auto px-4 pb-4"
      :class="selectedHostIds.size > 0 ? 'pt-2.5' : 'pt-4'"
    >
      <div class="border border-[#282F3E] rounded-lg overflow-x-auto bg-[#1C202B]">
        <table class="w-full min-w-[820px] text-left text-xs border-collapse">
          <thead>
            <tr class="bg-[#202532] text-[#8E99AF] border-b border-[#282F3E] font-medium whitespace-nowrap">
              <!-- Select All Checkbox -->
              <th class="py-2.5 px-3 w-8 text-center whitespace-nowrap">
                <input
                  type="checkbox"
                  :checked="isAllSelected"
                  :indeterminate="isSomeSelected"
                  class="rounded bg-[#161922] border-[#2D3547] text-blue-500 focus:ring-0 cursor-pointer w-3.5 h-3.5"
                  title="Select All"
                  @change="toggleSelectAll"
                />
              </th>
              <th class="py-2.5 px-2 w-10 text-center whitespace-nowrap">#</th>
              <th class="py-2.5 px-4 whitespace-nowrap">Host Name</th>
              <th class="py-2.5 px-4 whitespace-nowrap">SSH (Host:Port)</th>
              <th class="py-2.5 px-4 whitespace-nowrap">Database</th>
              <th class="py-2.5 px-4 whitespace-nowrap">Remote Path</th>
              <th class="py-2.5 px-4 whitespace-nowrap">Last Status</th>
              <th class="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#282F3E]">
            <tr v-if="filteredHosts.length === 0">
              <td colspan="8" class="py-12 text-center text-[#556073]">
                <Server class="w-8 h-8 mx-auto mb-2 text-[#40495C] opacity-50" />
                <p class="text-sm font-medium text-[#7E8B9F]">No connections found</p>
                <p class="text-xs text-[#556073] mt-1">
                  Click "New Connection" in the toolbar to create your first host
                </p>
              </td>
            </tr>
            <tr
              v-for="(h, index) in filteredHosts"
              :key="h.id"
              class="transition-colors"
              :class="selectedHostIds.has(h.id) ? 'bg-blue-900/20 hover:bg-blue-900/30' : 'hover:bg-[#222736]'"
            >
              <!-- Row Checkbox (only clicking checkbox toggles selection) -->
              <td class="py-3 px-3 text-center whitespace-nowrap">
                <input
                  type="checkbox"
                  :checked="selectedHostIds.has(h.id)"
                  class="rounded bg-[#161922] border-[#2D3547] text-blue-500 focus:ring-0 cursor-pointer w-3.5 h-3.5"
                  @change="toggleSelectHost(h.id)"
                />
              </td>

              <td class="py-3 px-2 text-center text-[#64748B] whitespace-nowrap">{{ index + 1 }}</td>
              <td class="py-3 px-4 text-white font-medium whitespace-nowrap">
                <div class="flex items-center space-x-2 min-w-0">
                  <span
                    class="w-2 h-2 rounded-full shrink-0"
                    :class="activeConnectedHostIds.has(h.id) ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]' : 'bg-slate-600'"
                  ></span>
                  <span class="truncate max-w-[190px]" :title="h.name">{{ h.name }}</span>
                  <span
                    v-if="h.group"
                    class="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px] font-normal shrink-0 max-w-[110px] truncate"
                    :title="`Group: ${h.group}`"
                  >
                    <Folder class="w-2.5 h-2.5 shrink-0" />
                    <span class="truncate">{{ h.group }}</span>
                  </span>
                  <ProdBadge v-if="h.isProduction" size="sm" />
                </div>
              </td>
              <td class="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">{{ h.ip }}:{{ h.port }}</td>
              <td class="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                <div class="flex items-center space-x-1.5">
                  <Database class="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>{{ h.dbHost || '127.0.0.1' }}:{{ h.dbPort || 3306 }}</span>
                  <span v-if="h.database" class="text-[#8E99AF]">({{ h.database }})</span>
                </div>
              </td>
              <td class="py-3 px-4 font-mono text-[#8E99AF] whitespace-nowrap max-w-[220px] truncate" :title="h.remotePath">
                {{ h.remotePath }}
              </td>
               <td class="py-3 px-4 whitespace-nowrap">
                 <span
                   class="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px]"
                   :class="
                     testResults[h.id]
                       ? testResults[h.id].success
                         ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                         : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                       : activeConnectedHostIds.has(h.id)
                         ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                         : 'bg-slate-800 text-slate-400 border border-slate-700/60'
                   "
                   :title="testResults[h.id]?.message"
                 >
                   <span>{{ testResults[h.id] ? (testResults[h.id].success ? 'Test Passed' : 'Test Failed') : (activeConnectedHostIds.has(h.id) ? 'Connected' : (h.status || 'Ready')) }}</span>
                 </span>
               </td>
              <td class="py-3 px-4 text-right whitespace-nowrap space-x-1 shrink-0" @click.stop>
                <button
                  type="button"
                  class="px-1.5 py-1 hover:bg-sky-500/20 text-slate-400 hover:text-sky-400 rounded text-[11px] transition-colors"
                  title="SSH Terminal"
                  @click="emit('open-terminal', h)"
                >
                  <Terminal class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="px-1.5 py-1 hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 rounded-lg text-[11px] transition-colors cursor-pointer"
                  title="SFTP File Manager"
                  @click.stop="emit('open-sftp', h.id)"
                >
                  <FolderSync class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="px-1.5 py-1 hover:bg-indigo-500/20 text-slate-400 hover:text-indigo-400 rounded-lg text-[11px] transition-colors cursor-pointer"
                  title="Open in Text Editor"
                  @click.stop="emit('open-editor', h)"
                >
                  <Code2 class="w-3.5 h-3.5" />
                </button>
                 <button
                   type="button"
                   class="px-2 py-1 hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 rounded-lg text-[11px] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                   :disabled="testingHostIds.has(h.id)"
                   title="Test Connection"
                   @click.stop="testHost(h)"
                 >
                   <LoaderCircle v-if="testingHostIds.has(h.id)" class="w-3.5 h-3.5 animate-spin" />
                   <Wifi v-else class="w-3.5 h-3.5" />
                 </button>
                 <button
                   type="button"
                   class="px-1.5 py-1 hover:bg-blue-500/20 text-slate-400 hover:text-blue-400 rounded-lg text-[11px] transition-colors cursor-pointer"
                   title="Edit Connection"
                  @click.stop="emit('edit-host', h)"
                >
                  <Pencil class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="px-1.5 py-1 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded text-[11px] transition-colors"
                  title="Delete from SQLite Database"
                  @click.stop="emit('delete-host', h.id)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Bottom Execution Status Bar -->
    <footer
      class="h-7 bg-[#1C202B] border-t border-[#282F3E] px-4 flex items-center justify-between text-[11px] text-[#8E99AF] shrink-0 whitespace-nowrap overflow-hidden select-none"
    >
      <div class="flex items-center space-x-4 truncate">
        <span class="flex items-center space-x-1 text-emerald-400 shrink-0">
          <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>All Services Operational</span>
        </span>
        <span class="hidden sm:inline">SSH Blast Concurrency: 10</span>
      </div>
      <div class="shrink-0 pl-2">
        <span>v{{ appVersion }} • UTF-8 • macOS Darwin</span>
      </div>
    </footer>

    <!-- Bulk Edit Modal Dialog -->
    <HostsBulkEditModal
      :show="showBulkEditModal"
      :selected-count="selectedHostIds.size"
      :available-groups="availableFilterGroups"
      @close="showBulkEditModal = false"
      @apply="handleApplyBulkEdit"
    />
  </div>
</template>
