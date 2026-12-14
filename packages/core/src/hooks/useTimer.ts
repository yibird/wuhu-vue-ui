import {
  getCurrentScope,
  onScopeDispose,
  readonly,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'

export interface UseIntervalFnOptions {
  /** Invoke the callback immediately when the interval starts. */
  immediate?: boolean
}

export interface UseIntervalFnReturn {
  start: () => void
  stop: () => void
  restart: () => void
  isActive: Readonly<Ref<boolean>>
}

const MAX_TIMER_DELAY = 2_147_483_647

/** Interval with pause/resume and automatic cleanup. */
export function useIntervalFn(
  callback: () => void,
  interval: MaybeRefOrGetter<number>,
  options: UseIntervalFnOptions = {},
): UseIntervalFnReturn {
  const active = ref(false)
  let timer: ReturnType<typeof setInterval> | undefined
  let generation = 0

  function stop() {
    generation += 1
    if (timer !== undefined) clearInterval(timer)
    timer = undefined
    active.value = false
  }

  function start() {
    stop()
    const delay = toValue(interval)
    if (!Number.isFinite(delay) || delay <= 0) return

    const currentGeneration = generation
    active.value = true
    if (options.immediate) {
      try {
        callback()
      } catch (error) {
        if (generation === currentGeneration) active.value = false
        throw error
      }
    }
    if (!active.value || generation !== currentGeneration) return
    timer = setInterval(callback, Math.min(delay, MAX_TIMER_DELAY))
  }

  function restart() {
    start()
  }

  if (typeof interval !== 'number') {
    watch(
      () => toValue(interval),
      () => {
        if (active.value) start()
      },
    )
  }

  if (getCurrentScope()) onScopeDispose(stop)

  return { start, stop, restart, isActive: readonly(active) }
}

export interface UseTimeoutFnReturn {
  start: () => void
  stop: () => void
  isPending: Readonly<Ref<boolean>>
}

/** Timeout with pending state and automatic cleanup. */
export function useTimeoutFn(
  callback: () => void,
  delay: MaybeRefOrGetter<number>,
): UseTimeoutFnReturn {
  const pending = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    pending.value = false
  }

  function start() {
    stop()
    const wait = toValue(delay)
    if (!Number.isFinite(wait) || wait < 0) return

    pending.value = true
    timer = setTimeout(
      () => {
        timer = undefined
        pending.value = false
        callback()
      },
      Math.min(wait, MAX_TIMER_DELAY),
    )
  }

  if (typeof delay !== 'number') {
    watch(
      () => toValue(delay),
      () => {
        if (pending.value) start()
      },
    )
  }

  if (getCurrentScope()) onScopeDispose(stop)

  return { start, stop, isPending: readonly(pending) }
}
