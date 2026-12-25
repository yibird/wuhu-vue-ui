import {
  computed,
  getCurrentScope,
  onScopeDispose,
  readonly,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'

interface SharedMediaQueryEntry {
  mediaQuery: MediaQueryList
  matchMediaFn: typeof window.matchMedia
  matches: ShallowRef<boolean>
  count: number
  handler: (event: MediaQueryListEvent) => void
}

const sharedMediaQueries = new Map<string, SharedMediaQueryEntry>()

function detachMediaQuery(entry: SharedMediaQueryEntry) {
  if (typeof entry.mediaQuery.removeEventListener === 'function') {
    entry.mediaQuery.removeEventListener('change', entry.handler)
  } else {
    entry.mediaQuery.removeListener(entry.handler)
  }
}

function acquireMediaQuery(query: string): { matches: ShallowRef<boolean>; release: () => void } {
  const matchMediaFn = window.matchMedia
  let entry = sharedMediaQueries.get(query)

  if (entry && entry.matchMediaFn !== matchMediaFn) {
    detachMediaQuery(entry)
    sharedMediaQueries.delete(query)
    entry = undefined
  }

  if (!entry) {
    const mediaQuery = matchMediaFn(query)
    const matches = shallowRef(mediaQuery.matches)
    const handler = (event: MediaQueryListEvent) => {
      matches.value = event.matches
    }
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handler)
    } else {
      mediaQuery.addListener(handler)
    }
    entry = { mediaQuery, matchMediaFn, matches, count: 0, handler }
    sharedMediaQueries.set(query, entry)
  }

  entry.count += 1
  const currentEntry = entry
  let released = false

  return {
    matches: currentEntry.matches,
    release: () => {
      if (released) return
      released = true
      currentEntry.count -= 1
      if (currentEntry.count <= 0) {
        detachMediaQuery(currentEntry)
        if (sharedMediaQueries.get(query) === currentEntry) {
          sharedMediaQueries.delete(query)
        }
      }
    },
  }
}

/**
 * Reactive `matchMedia` wrapper. Shares a single listener per query string
 * across active scopes, re-subscribes when a reactive query changes, and
 * removes the listener on scope disposal.
 */
export function useMediaQuery(query: MaybeRefOrGetter<string>): Readonly<Ref<boolean>> {
  if (typeof query === 'string') {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return readonly(shallowRef(false))
    }
    if (!getCurrentScope()) {
      return readonly(shallowRef(window.matchMedia(query).matches))
    }
    const { matches, release } = acquireMediaQuery(query)
    onScopeDispose(release)
    return readonly(matches)
  }

  const currentSubscription = shallowRef<{ matches: ShallowRef<boolean> } | null>(null)
  let releaseCurrent: (() => void) | undefined

  function stop() {
    releaseCurrent?.()
    releaseCurrent = undefined
    currentSubscription.value = null
  }

  function start(nextQuery: string) {
    stop()
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const subscription = acquireMediaQuery(nextQuery)
    currentSubscription.value = { matches: subscription.matches }
    releaseCurrent = subscription.release
  }

  watch(() => toValue(query), start, { immediate: true })

  if (getCurrentScope()) onScopeDispose(stop)

  return computed(() => currentSubscription.value?.matches.value ?? false)
}

/** Reactive `prefers-reduced-motion: reduce`. */
export function usePrefersReducedMotion(): Readonly<Ref<boolean>> {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}
