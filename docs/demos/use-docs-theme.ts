import { computed } from 'vue'
import { theme } from '../../playground/src/theme'

export function useDocsTheme() {
  const isDark = computed(() => theme.value === 'dark')
  return { theme, isDark }
}
