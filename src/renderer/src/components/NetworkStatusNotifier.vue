<script setup lang="ts">
import { computed } from 'vue'
import { Wifi, WifiOff, AlertTriangle } from 'lucide-vue-next'
import { useNetworkStatus } from '../composables/useNetworkStatus'

const { status, latency, showRestoredBanner } = useNetworkStatus()

const indicatorConfig = computed(() => {
  if (status.value === 'offline') {
    return {
      icon: WifiOff,
      label: 'Offline',
      title: 'No Internet Connection',
      containerClass: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
      iconClass: 'text-rose-400 animate-pulse'
    }
  }

  if (status.value === 'unstable') {
    return {
      icon: AlertTriangle,
      label: latency.value > 0 ? `${latency.value}ms` : 'Slow',
      title: `Unstable Internet Connection (${latency.value > 0 ? `${latency.value}ms` : 'High latency'})`,
      containerClass: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
      iconClass: 'text-amber-400'
    }
  }

  const msLabel = latency.value > 0 ? `${latency.value}ms` : '--'
  const isModerate = latency.value >= 250

  if (showRestoredBanner.value) {
    return {
      icon: Wifi,
      label: msLabel,
      title: `Internet Connection Restored (${msLabel})`,
      containerClass: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200',
      iconClass: 'text-emerald-400'
    }
  }

  if (isModerate) {
    return {
      icon: Wifi,
      label: msLabel,
      title: `Internet Connected (${msLabel})`,
      containerClass: 'bg-amber-500/10 border-amber-500/25 text-amber-300',
      iconClass: 'text-amber-400'
    }
  }

  return {
    icon: Wifi,
    label: msLabel,
    title: `Internet Connected (${msLabel})`,
    containerClass: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300',
    iconClass: 'text-emerald-400'
  }
})
</script>

<template>
  <div
    :title="indicatorConfig.title"
    class="h-7 px-2 rounded-lg border flex items-center space-x-1.5 text-[11px] font-mono cursor-default select-none"
    :class="indicatorConfig.containerClass"
  >
    <component
      :is="indicatorConfig.icon"
      class="w-3.5 h-3.5 shrink-0"
      :class="indicatorConfig.iconClass"
    />
    <span class="leading-none">{{ indicatorConfig.label }}</span>
  </div>
</template>
