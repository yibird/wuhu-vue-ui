import { computed, ref, watch } from 'vue'
import type { FileViewerResolvedTheme, FileViewerTheme } from '../types'

/**
 * Resolves `theme="auto"` once from the app selector or OS preference.
 * Runtime theme switches are driven by CSS selectors without extra listeners.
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

  function setTheme(theme: FileViewerResolvedTheme) {
    themeOverride.value = theme
    options.onUpdateTheme(theme)
  }

  function toggleTheme() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  watch(options.theme, (next) => {
    themeOverride.value = null
    if (next === 'auto') autoTheme.value = readAutoTheme()
  })

  return {
    resolvedTheme,
    isDark,
    setTheme,
    toggleTheme,
  }
}
