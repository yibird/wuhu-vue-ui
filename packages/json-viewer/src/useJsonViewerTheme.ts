import { useMediaQuery } from '@wuhu-vue-ui/core'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { JsonViewerResolvedTheme, JsonViewerTheme } from './types'

function normalizeConfiguredTheme(theme: JsonViewerTheme): JsonViewerResolvedTheme | 'auto' {
  if (theme === 'dark' || theme === 'vs-dark') return 'dark'
  if (theme === 'light' || theme === 'vs') return 'light'
  return 'auto'
}

function readHostTheme(): JsonViewerResolvedTheme | null {
  if (typeof document === 'undefined') return null
  const root = document.documentElement
  const body = document.body

  const explicit =
    root.getAttribute('data-w-theme') ??
    body?.getAttribute('data-w-theme') ??
    root.getAttribute('data-theme') ??
    body?.getAttribute('data-theme')

  if (explicit === 'dark') return 'dark'
  if (explicit === 'light') return 'light'
  if (root.classList.contains('dark') || body?.classList.contains('dark')) return 'dark'
  return null
}

export interface UseJsonViewerThemeOptions {
  theme: () => JsonViewerTheme
  onUpdateTheme: (theme: JsonViewerResolvedTheme) => void
}

/**
 * Resolves light/dark mode for `JsonViewer`:
 * - Explicit `light`/`dark` (and legacy `vs`/`vs-dark` aliases) force that scheme.
 * - `'auto'` reacts live to host `[data-w-theme]` / `[data-theme]` / `.dark`
 *   attributes and OS `prefers-color-scheme: dark` changes.
 */
export function useJsonViewerTheme(options: UseJsonViewerThemeOptions) {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const hostTheme = ref<JsonViewerResolvedTheme | null>(readHostTheme())
  const userOverride = ref<JsonViewerResolvedTheme | null>(null)

  const configuredTheme = computed(() => normalizeConfiguredTheme(options.theme()))

  /** Explicit theme when forced by prop or user toggle; `null` when purely `'auto'`. */
  const explicitTheme = computed<JsonViewerResolvedTheme | null>(() => {
    if (userOverride.value) return userOverride.value
    return configuredTheme.value === 'auto' ? null : configuredTheme.value
  })

  const resolvedTheme = computed<JsonViewerResolvedTheme>(() => {
    if (explicitTheme.value) return explicitTheme.value
    if (hostTheme.value) return hostTheme.value
    return prefersDark.value ? 'dark' : 'light'
  })

  const isDark = computed(() => resolvedTheme.value === 'dark')

  function setTheme(next: JsonViewerResolvedTheme) {
    userOverride.value = next
    options.onUpdateTheme(next)
  }

  function toggleTheme() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  watch(options.theme, () => {
    userOverride.value = null
  })

  let observer: MutationObserver | undefined

  function syncHostTheme() {
    hostTheme.value = readHostTheme()
  }

  onMounted(() => {
    syncHostTheme()
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return
    observer = new MutationObserver(syncHostTheme)
    const config: MutationObserverInit = {
      attributes: true,
      attributeFilter: ['data-w-theme', 'data-theme', 'class'],
    }
    observer.observe(document.documentElement, config)
    if (document.body) observer.observe(document.body, config)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = undefined
  })

  return {
    explicitTheme,
    resolvedTheme,
    isDark,
    setTheme,
    toggleTheme,
  }
}
