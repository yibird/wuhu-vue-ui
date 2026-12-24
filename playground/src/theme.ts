import { ref } from 'vue'

export type DocsTheme = 'light' | 'dark'

function initialTheme(): DocsTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const theme = ref<DocsTheme>(initialTheme())

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = theme.value
}

export function setTheme(next: DocsTheme) {
  theme.value = next
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = next
  }
}

export function toggleTheme() {
  setTheme(theme.value === 'light' ? 'dark' : 'light')
}
