import { getCurrentScope, onScopeDispose } from 'vue'
import type { RippleOptions } from './types'

const DEFAULT_DURATION = 600
const FALLBACK_DELAY = 100
const MAX_ACTIVE_WAVES = 8

const activeWavesByElement = new WeakMap<HTMLElement, Set<() => void>>()

function isElementDisabled(element: HTMLElement): boolean {
  if ('disabled' in element && Boolean((element as HTMLButtonElement).disabled)) {
    return true
  }
  return element.getAttribute('aria-disabled') === 'true'
}

function resolveDuration(duration?: number): number {
  const value = duration ?? DEFAULT_DURATION
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : DEFAULT_DURATION
}

function isKeyboardActivation(event: Event): boolean {
  return event.type === 'click' && (event as MouseEvent).detail === 0
}

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export interface RippleHandle {
  wave: HTMLElement
  dispose: () => void
}

/**
 * Creates a ripple wave and returns a handle whose `dispose()` releases the
 * node, its listener and its fallback timer. `onDispose` runs for every path
 * (animation end, fallback timeout or manual disposal).
 */
export function spawnRipple(
  element: HTMLElement,
  event: Event | undefined,
  options: RippleOptions,
  onDispose?: () => void,
): RippleHandle | null {
  if (options.disabled || isReducedMotion()) return null
  if (!element || typeof element.ownerDocument === 'undefined') return null
  if (isElementDisabled(element)) return null

  const duration = resolveDuration(options.duration)
  // A zero-duration wave has no visible animation; skip creating any DOM.
  if (duration <= 0) return null

  const doc = element.ownerDocument
  const rect = element.getBoundingClientRect()
  const scaleX = element.offsetWidth > 0 && rect.width > 0 ? rect.width / element.offsetWidth : 1
  const scaleY =
    element.offsetHeight > 0 && rect.height > 0 ? rect.height / element.offsetHeight : 1
  const width =
    element.clientWidth > 0
      ? element.clientWidth
      : Number.isFinite(rect.width)
        ? rect.width / scaleX
        : 0
  const height =
    element.clientHeight > 0
      ? element.clientHeight
      : Number.isFinite(rect.height)
        ? rect.height / scaleY
        : 0
  const scrollLeft = element.scrollLeft || 0
  const scrollTop = element.scrollTop || 0
  const centered = options.center === true || !event || isKeyboardActivation(event)

  let originX = width / 2
  let originY = height / 2

  if (!centered) {
    const pointer = event as MouseEvent
    originX = Number.isFinite(pointer.clientX)
      ? (pointer.clientX - rect.left) / scaleX - (element.clientLeft || 0)
      : width / 2
    originY = Number.isFinite(pointer.clientY)
      ? (pointer.clientY - rect.top) / scaleY - (element.clientTop || 0)
      : height / 2
  }

  const radius = Math.hypot(Math.max(originX, width - originX), Math.max(originY, height - originY))

  let elementSet = activeWavesByElement.get(element)
  if (!elementSet) {
    elementSet = new Set()
    activeWavesByElement.set(element, elementSet)
  }
  while (elementSet.size >= MAX_ACTIVE_WAVES) {
    const oldest = elementSet.values().next().value
    if (!oldest) break
    oldest()
  }

  const wave = doc.createElement('span')
  wave.className = 'w-ripple__wave'
  wave.setAttribute('aria-hidden', 'true')
  wave.style.width = `${radius * 2}px`
  wave.style.height = `${radius * 2}px`
  wave.style.left = `${originX + scrollLeft - radius}px`
  wave.style.top = `${originY + scrollTop - radius}px`
  wave.style.setProperty('--w-ripple-color', options.color ?? 'currentColor')

  wave.style.setProperty('--w-ripple-duration', `${duration}ms`)

  let fallback: ReturnType<typeof setTimeout> | undefined
  let disposed = false

  const remove = () => {
    if (disposed) return
    disposed = true
    if (fallback !== undefined) {
      clearTimeout(fallback)
      fallback = undefined
    }
    elementSet.delete(remove)
    if (elementSet.size === 0) {
      activeWavesByElement.delete(element)
    }
    wave.removeEventListener('animationend', remove)
    wave.remove()
    onDispose?.()
  }

  elementSet.add(remove)
  wave.addEventListener('animationend', remove)
  fallback = setTimeout(remove, duration + FALLBACK_DELAY)
  element.appendChild(wave)

  return { wave, dispose: remove }
}

/**
 * Creates a ripple wave inside `element` and removes it after the animation.
 *
 * Returns the created wave, or `null` when the ripple is disabled.
 */
export function createRipple(
  element: HTMLElement,
  event?: Event,
  options: RippleOptions = {},
): HTMLElement | null {
  return spawnRipple(element, event, options)?.wave ?? null
}

export interface UseRippleReturn {
  createRipple: typeof createRipple
}

export function useRipple(): UseRippleReturn {
  const disposers = new Set<() => void>()

  function ripple(element: HTMLElement, event?: Event, options: RippleOptions = {}) {
    let dispose: (() => void) | undefined
    const handle = spawnRipple(element, event, options, () => {
      if (dispose) disposers.delete(dispose)
    })
    if (!handle) return null

    dispose = handle.dispose
    disposers.add(dispose)
    return handle.wave
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      // `dispose` removes the node, listener and timer, then deletes itself
      // from the set through the callback.
      for (const dispose of Array.from(disposers)) dispose()
      disposers.clear()
    })
  }

  return { createRipple: ripple }
}
