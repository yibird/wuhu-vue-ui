import { computed, getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue'
import { useClipboard } from './useClipboard'

export interface UseCopyActionOptions {
  /** Resolve the text to copy synchronously or asynchronously. */
  getText: () => (() => string | Promise<string>) | undefined
  /** Whether copying is currently blocked by disabled or inert state. */
  isBlocked: () => boolean
  /** How long the copied state remains active, in milliseconds. */
  duration: () => number
  onCopy?: (isSupported: boolean) => void
  onSuccess?: (text: string) => void
  onError?: (error: Error) => void
}

/**
 * Coordinates optional async text resolution with clipboard writes while
 * guarding against stale completions after `reset()` or scope disposal.
 */
export function useCopyAction(options: UseCopyActionOptions) {
  const {
    copied,
    loading: clipboardLoading,
    error: clipboardError,
    isSupported,
    copy: writeClipboard,
    reset: resetClipboard,
  } = useClipboard({
    duration: options.duration,
    onSuccess: options.onSuccess,
    onError: options.onError,
  })

  const localError = shallowRef<Error | null>(null)
  const resolving = ref(false)
  let disposed = false
  let requestId = 0

  const loading = computed(() => resolving.value || clipboardLoading.value)
  const error = computed(() => localError.value ?? clipboardError.value)

  function reset(): void {
    requestId += 1
    resolving.value = false
    localError.value = null
    resetClipboard()
  }

  function fail(nextError: Error): false {
    reset()
    localError.value = nextError
    try {
      options.onError?.(nextError)
    } catch {
      // Ignore consumer callback errors so async copy actions settle cleanly.
    }
    return false
  }

  async function execute(): Promise<boolean> {
    if (disposed || options.isBlocked() || loading.value) return false

    try {
      options.onCopy?.(isSupported.value)
    } catch {
      // Ignore consumer callback errors so async copy actions settle cleanly.
    }

    const currentRequest = ++requestId
    const getter = options.getText()
    let resolvedText: string | undefined

    resolving.value = true
    try {
      resolvedText = getter ? await getter() : undefined
    } catch (cause) {
      if (disposed || currentRequest !== requestId || options.isBlocked()) return false
      return fail(cause instanceof Error ? cause : new Error(String(cause)))
    } finally {
      if (currentRequest === requestId) resolving.value = false
    }

    if (disposed || currentRequest !== requestId || options.isBlocked()) return false

    if (typeof resolvedText !== 'string') {
      return fail(new Error('Copy requires a `text` function that returns a string'))
    }

    localError.value = null
    return writeClipboard(resolvedText)
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      requestId += 1
      resolving.value = false
    })
  }

  return {
    copied,
    loading,
    error,
    isSupported,
    execute,
    reset,
  }
}
