interface TickEntry {
  listeners: Set<(now: number) => void>
  timer?: ReturnType<typeof setInterval>
}

const MAX_TIMER_INTERVAL = 2_147_483_647
const tickEntries = new Map<number, TickEntry>()

/**
 * Subscribes to a clock shared by every instance using the same interval.
 * The entry (and its timer) is removed when the last listener unsubscribes.
 */
export function subscribeTick(interval: number, listener: (now: number) => void): () => void {
  if (!Number.isFinite(interval) || interval <= 0) return () => {}
  const delay = Math.min(interval, MAX_TIMER_INTERVAL)

  let entry = tickEntries.get(delay)
  if (!entry) {
    entry = { listeners: new Set() }
    tickEntries.set(delay, entry)
  }

  entry.listeners.add(listener)

  if (entry.timer === undefined && typeof setInterval === 'function') {
    const current = entry
    current.timer = setInterval(() => {
      const now = Date.now()
      for (const item of Array.from(current.listeners)) {
        try {
          item(now)
        } catch {
          // Isolate listener errors so other subscribers still tick.
        }
      }
    }, delay)
  }

  const subscribedEntry = entry
  let unsubscribed = false

  return () => {
    if (unsubscribed) return
    unsubscribed = true

    subscribedEntry.listeners.delete(listener)
    if (subscribedEntry.listeners.size === 0) {
      if (subscribedEntry.timer !== undefined) clearInterval(subscribedEntry.timer)
      if (tickEntries.get(delay) === subscribedEntry) {
        tickEntries.delete(delay)
      }
    }
  }
}
