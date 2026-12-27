import { ref, type Ref } from 'vue'

declare const __APP_VERSION__: string

const UPDATE_CHECK_KEY = 'pullman_last_update_check'
const CACHED_RELEASE_KEY = 'pullman_latest_release'
const UPDATE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000
const RELEASES_API_URL = 'https://api.github.com/repos/bobbyrinaldo29/pullman-ssh/releases/latest'
const TAGS_API_URL = 'https://api.github.com/repos/bobbyrinaldo29/pullman-ssh/tags?per_page=1'
const RELEASES_PAGE_URL = 'https://github.com/bobbyrinaldo29/pullman-ssh/releases'

const isCheckingUpdate = ref(false)
const updateMessage = ref('')
const updateAvailable = ref(false)
const latestVersion = ref('')
const releaseUrl = ref('')

let backgroundTimer: ReturnType<typeof setInterval> | null = null
let isInitialized = false

export function compareVersions(latest: string, current: string): boolean {
  const latestParts = latest.replace(/^v/, '').split('.').map(Number)
  const currentParts = current.replace(/^v/, '').split('.').map(Number)
  for (let i = 0; i < Math.max(latestParts.length, currentParts.length); i++) {
    const l = Number.isFinite(latestParts[i]) ? latestParts[i] : 0
    const c = Number.isFinite(currentParts[i]) ? currentParts[i] : 0
    if (l !== c) {
      return l > c
    }
  }
  return false
}

function restoreCachedRelease(currentVersion: string): void {
  try {
    const raw = localStorage.getItem(CACHED_RELEASE_KEY)
    if (!raw) return
    const cached = JSON.parse(raw) as { version?: string; url?: string }
    if (cached.version && compareVersions(cached.version, currentVersion)) {
      updateAvailable.value = true
      latestVersion.value = cached.version
      releaseUrl.value = cached.url || RELEASES_PAGE_URL
      updateMessage.value = `Update ${cached.version} is available.`
    } else {
      localStorage.removeItem(CACHED_RELEASE_KEY)
    }
  } catch {
    // ignore invalid cache
  }
}

async function fetchLatestRelease(): Promise<{ version: string; url: string }> {
  const response = await fetch(RELEASES_API_URL, {
    headers: { Accept: 'application/vnd.github+json' }
  })
  if (response.ok) {
    const release = (await response.json()) as { tag_name?: string; html_url?: string }
    return {
      version: release.tag_name || '',
      url: release.html_url || RELEASES_PAGE_URL
    }
  }

  if (response.status === 404) {
    const tagsRes = await fetch(TAGS_API_URL, {
      headers: { Accept: 'application/vnd.github+json' }
    })
    if (tagsRes.ok) {
      const tags = (await tagsRes.json()) as Array<{ name?: string }>
      const topTag = tags[0]?.name || ''
      return {
        version: topTag,
        url: RELEASES_PAGE_URL
      }
    }
  }

  throw new Error(`Update check failed (${response.status})`)
}

export interface UseAppUpdateReturn {
  currentVersion: string
  isCheckingUpdate: Ref<boolean>
  updateMessage: Ref<string>
  updateAvailable: Ref<boolean>
  latestVersion: Ref<string>
  releaseUrl: Ref<string>
  checkForUpdates: (silent?: boolean) => Promise<void>
  openUpdatePage: () => void
  initBackgroundUpdateCheck: () => void
  stopBackgroundUpdateCheck: () => void
}

export function useAppUpdate(): UseAppUpdateReturn {
  const currentVersion = __APP_VERSION__

  async function checkForUpdates(silent = false): Promise<void> {
    if (isCheckingUpdate.value) return
    isCheckingUpdate.value = true
    if (!silent) updateMessage.value = ''

    try {
      const latest = await fetchLatestRelease()
      const hasUpdate = Boolean(latest.version) && compareVersions(latest.version, currentVersion)

      updateAvailable.value = hasUpdate
      latestVersion.value = latest.version
      releaseUrl.value = latest.url
      updateMessage.value = hasUpdate
        ? `Update ${latest.version} is available.`
        : `You are using the latest version (${currentVersion}).`

      if (hasUpdate) {
        localStorage.setItem(
          CACHED_RELEASE_KEY,
          JSON.stringify({ version: latest.version, url: latest.url })
        )
        if (!silent && latest.url) {
          window.open(latest.url, '_blank')
        }
      } else {
        localStorage.removeItem(CACHED_RELEASE_KEY)
      }

      localStorage.setItem(UPDATE_CHECK_KEY, String(Date.now()))
    } catch (err: unknown) {
      if (!silent) {
        updateMessage.value = err instanceof Error ? err.message : String(err)
      }
    } finally {
      isCheckingUpdate.value = false
    }
  }

  function openUpdatePage(): void {
    window.open(releaseUrl.value || RELEASES_PAGE_URL, '_blank')
  }

  function initBackgroundUpdateCheck(): void {
    if (isInitialized) return
    isInitialized = true

    restoreCachedRelease(currentVersion)

    const runIfDue = (): void => {
      const lastCheck = Number(localStorage.getItem(UPDATE_CHECK_KEY) || 0)
      if (Date.now() - lastCheck >= UPDATE_INTERVAL_MS) {
        void checkForUpdates(true)
      }
    }

    runIfDue()
    backgroundTimer = setInterval(runIfDue, 60 * 60 * 1000)
  }

  function stopBackgroundUpdateCheck(): void {
    if (backgroundTimer) {
      clearInterval(backgroundTimer)
      backgroundTimer = null
    }
  }

  return {
    currentVersion,
    isCheckingUpdate,
    updateMessage,
    updateAvailable,
    latestVersion,
    releaseUrl,
    checkForUpdates,
    openUpdatePage,
    initBackgroundUpdateCheck,
    stopBackgroundUpdateCheck
  }
}
