import { computed, onScopeDispose, ref, watch } from 'vue'
import type { FileViewerResolvedTheme, FileViewerTheme } from '../types'

/**
 * Resolves `theme="auto"` from app theme attributes/classes or OS preference.
 */
export function readAutoTheme(): FileViewerResolvedTheme {
  if (typeof document !== 'undefined') {
    const explicit =
      document.documentElement.getAttribute('data-w-theme') ??
      document.body?.getAttribute('data-w-theme') ??
      document.documentElement.getAttribute('data-theme') ??
      (document.documentElement.classList.contains('dark') ? 'dark' : null)
    if (explicit === 'light' || explicit === 'dark') return explicit
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

export interface UseViewerThemeOptions {
  theme: () => FileViewerTheme
  onUpdateTheme: (theme: FileViewerResolvedTheme) => void
}

export function useViewerTheme(options: UseViewerThemeOptions) {
  const autoTheme = ref<FileViewerResolvedTheme>(readAutoTheme())
  const themeOverride = ref<FileViewerResolvedTheme | null>(null)

  const resolvedTheme = computed<FileViewerResolvedTheme>(() => {
    if (themeOverride.value) return themeOverride.value
    const configured = options.theme()
    if (configured === 'light' || configured === 'dark') return configured
    return autoTheme.value
  })

  const isDark = computed(() => resolvedTheme.value === 'dark')

  let observer: MutationObserver | null = null
  let mediaQuery: MediaQueryList | null = null

  function syncAutoTheme() {
    autoTheme.value = readAutoTheme()
  }

  function stopAutoTracking() {
    observer?.disconnect()
    observer = null
    if (mediaQuery) {
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', syncAutoTheme)
      } else {
        mediaQuery.removeListener(syncAutoTheme)
      }
      mediaQuery = null
    }
  }

  function startAutoTracking() {
    stopAutoTracking()
    syncAutoTheme()
    if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(syncAutoTheme)
      const attrFilter = ['data-w-theme', 'data-theme', 'class']
      observer.observe(document.documentElement, { attributes: true, attributeFilter: attrFilter })
      if (document.body) {
        observer.observe(document.body, { attributes: true, attributeFilter: ['data-w-theme'] })
      }
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', syncAutoTheme)
      } else {
        mediaQuery.addListener(syncAutoTheme)
      }
    }
  }

  function setTheme(theme: FileViewerResolvedTheme) {
    themeOverride.value = theme
    options.onUpdateTheme(theme)
  }

  function toggleTheme() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  watch(
    options.theme,
    (next) => {
      themeOverride.value = null
      if (next === 'auto') startAutoTracking()
      else stopAutoTracking()
    },
    { immediate: true },
  )

  onScopeDispose(stopAutoTracking)

  return {
    resolvedTheme,
    isDark,
    setTheme,
    toggleTheme,
  }
}
