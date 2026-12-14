import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export interface UseViewerFullscreenOptions {
  rootRef: Ref<HTMLElement | undefined>
  onFullscreenChange: (active: boolean) => void
}

export function useViewerFullscreen(options: UseViewerFullscreenOptions) {
  const isFullscreen = ref(false)
  const pseudoFullscreen = ref(false)

  function exitPseudoFullscreen(): boolean {
    if (!pseudoFullscreen.value) return false
    pseudoFullscreen.value = false
    isFullscreen.value = false
    options.onFullscreenChange(false)
    return true
  }

  function handleFullscreenChange() {
    if (typeof document === 'undefined') return
    const active = document.fullscreenElement === options.rootRef.value
    if (active) {
      isFullscreen.value = true
      pseudoFullscreen.value = false
      options.onFullscreenChange(true)
      return
    }
    if (!pseudoFullscreen.value && isFullscreen.value) {
      isFullscreen.value = false
      options.onFullscreenChange(false)
    }
  }

  async function exitFullscreen(): Promise<void> {
    if (typeof document === 'undefined') return
    if (!isFullscreen.value && document.fullscreenElement !== options.rootRef.value) return
    if (exitPseudoFullscreen()) return
    try {
      await document.exitFullscreen?.()
    } catch {
      // Ignore fullscreen exit failures.
    }
  }

  async function toggleFullscreen(): Promise<void> {
    if (typeof document === 'undefined') return
    if (isFullscreen.value || document.fullscreenElement === options.rootRef.value) {
      await exitFullscreen()
      return
    }

    try {
      if (options.rootRef.value?.requestFullscreen) {
        await options.rootRef.value.requestFullscreen()
        return
      }
    } catch {
      // Fall back to an in-page overlay.
    }

    pseudoFullscreen.value = true
    isFullscreen.value = true
    options.onFullscreenChange(true)
  }

  onMounted(() => {
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', handleFullscreenChange)
    }
  })

  onBeforeUnmount(() => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  })

  return {
    isFullscreen,
    pseudoFullscreen,
    toggleFullscreen,
    exitFullscreen,
    exitPseudoFullscreen,
  }
}
