import { computed, getCurrentScope, onScopeDispose, readonly, ref, shallowRef } from 'vue'
import { copyText } from '../utils/copy'

const MAX_COPY_DURATION = 2_147_483_647

export interface UseCopyOptions {
  /** How long `copied` stays true, in milliseconds or as a getter. Defaults to 1800. */
  duration?: number | (() => number)
  /** Called whenever a copy attempt succeeds. */
  onSuccess?: (text: string) => void
  /** Called whenever a copy attempt fails. */
  onError?: (error: Error) => void
}

/**
 * Reactive clipboard state around `copyText`.
 */
export function useCopy(options: UseCopyOptions = {}) {
  const copied = ref(false)
  const loading = ref(false)
  const error = shallowRef<Error | null>(null)

  const isSupported = computed(() => {
    if (typeof navigator === 'undefined' || typeof document === 'undefined') return false

    // The async Clipboard API requires a secure context; otherwise the
    // legacy `execCommand` fallback is the only option.
    const canUseAsyncApi =
      typeof window !== 'undefined' &&
      Boolean(window.isSecureContext) &&
      typeof navigator.clipboard?.writeText === 'function'
    const canUseFallback = typeof document.execCommand === 'function'

    return canUseAsyncApi || canUseFallback
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  let generation = 0

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  function reset() {
    generation++
    clearTimer()
    copied.value = false
    loading.value = false
    error.value = null
  }

  async function copy(text: string): Promise<boolean> {
    if (disposed || loading.value) return false

    const requestId = ++generation

    clearTimer()
    loading.value = true
    error.value = null

    try {
      await copyText(text)
      if (disposed || requestId !== generation) return false

      copied.value = true
      const rawDuration =
        typeof options.duration === 'function' ? options.duration() : options.duration
      const delay =
        rawDuration === undefined || !Number.isFinite(rawDuration)
          ? 1800
          : Math.min(Math.max(0, rawDuration), MAX_COPY_DURATION)
      timer = setTimeout(() => {
        timer = undefined
        if (disposed || requestId !== generation) return
        copied.value = false
      }, delay)

      try {
        options.onSuccess?.(text)
      } catch {
        // Callback failures are outside the copy semantics.
      }

      return true
    } catch (cause) {
      if (disposed || requestId !== generation) return false

      const nextError = cause instanceof Error ? cause : new Error(String(cause))
      copied.value = false
      error.value = nextError

      try {
        options.onError?.(nextError)
      } catch {
        // Callback failures must not reject copy().
      }

      return false
    } finally {
      if (!disposed && requestId === generation) {
        loading.value = false
      }
    }
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      clearTimer()
      loading.value = false
    })
  }

  return {
    copied: readonly(copied),
    loading: readonly(loading),
    error: readonly(error),
    isSupported,
    copy,
    reset,
  }
}
