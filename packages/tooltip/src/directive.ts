import { autoUpdate, computePosition } from '@floating-ui/vue'
import type { Directive } from 'vue'
import { addDescribedBy, removeDescribedBy, resolveTheme } from './a11y'
import { createTooltipMiddleware, getArrowStyles } from './positioning'
import type { TooltipDirectiveValue, TooltipPlacement } from './types'

interface NormalizedOptions {
  content: string
  placement: TooltipPlacement
  offset: number
  arrow: boolean
  showDelay: number
  hideDelay: number
}

interface DirectiveState {
  options: NormalizedOptions | null
  floating: HTMLDivElement | null
  surfaceEl: HTMLDivElement | null
  contentEl: HTMLSpanElement | null
  arrowEl: HTMLSpanElement | null
  stopAutoUpdate: (() => void) | undefined
  showTimer: ReturnType<typeof setTimeout> | undefined
  hideTimer: ReturnType<typeof setTimeout> | undefined
  originalTitle: string | null
  suppressed: boolean
  id: string
  positionSeq: number
  cancelLeave: (() => void) | null
  listeners: [string, EventListener][]
}

const DEFAULT_SHOW_DELAY = 300
const DEFAULT_HIDE_DELAY = 0
const DEFAULT_OFFSET = 8

const states = new WeakMap<HTMLElement, DirectiveState>()
let activeElement: HTMLElement | null = null
let uid = 0
let listeningEscape = false

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !activeElement) return
  const activeState = states.get(activeElement)
  if (!activeState?.floating) return
  activeState.suppressed = true
  hideNow(activeElement, activeState)
}

function syncEscapeListener() {
  if (typeof document === 'undefined') return
  if (activeElement && !listeningEscape) {
    listeningEscape = true
    document.addEventListener('keydown', handleDocumentKeydown, true)
  } else if (!activeElement && listeningEscape) {
    listeningEscape = false
    document.removeEventListener('keydown', handleDocumentKeydown, true)
  }
}

function normalize(value: TooltipDirectiveValue): NormalizedOptions | null {
  if (!value) return null

  const options =
    typeof value === 'string' ? { content: value } : { ...value, content: value.content ?? '' }

  const content = options.content.trim()
  if (!content) return null

  return {
    content: options.content,
    placement: options.placement ?? 'top',
    offset:
      options.offset !== undefined && Number.isFinite(options.offset)
        ? options.offset
        : DEFAULT_OFFSET,
    arrow: options.arrow ?? true,
    showDelay:
      options.showDelay !== undefined &&
      Number.isFinite(options.showDelay) &&
      options.showDelay >= 0
        ? options.showDelay
        : DEFAULT_SHOW_DELAY,
    hideDelay:
      options.hideDelay !== undefined &&
      Number.isFinite(options.hideDelay) &&
      options.hideDelay >= 0
        ? options.hideDelay
        : DEFAULT_HIDE_DELAY,
  }
}

function isDisabled(value: TooltipDirectiveValue): boolean {
  return typeof value === 'object' && value !== null && Boolean(value.disabled)
}

function syncArrowElement(state: DirectiveState, showArrow: boolean) {
  const floating = state.floating
  const surface = state.surfaceEl
  if (!floating || !surface) return

  floating.classList.toggle('has-arrow', showArrow)

  if (showArrow) {
    if (!state.arrowEl) {
      const arrowEl = document.createElement('span')
      arrowEl.className = 'w-tooltip__arrow'
      arrowEl.setAttribute('aria-hidden', 'true')
      surface.appendChild(arrowEl)
      state.arrowEl = arrowEl
    }
  } else if (state.arrowEl) {
    state.arrowEl.remove()
    state.arrowEl = null
  }
}

function updatePosition(el: HTMLElement, state: DirectiveState) {
  const floating = state.floating
  const options = state.options
  if (!floating || !options) return

  const arrowEl = options.arrow ? state.arrowEl : null
  const seq = ++state.positionSeq

  void computePosition(el, floating, {
    placement: options.placement,
    strategy: 'fixed',
    middleware: createTooltipMiddleware(() => options.offset, arrowEl),
  })
    .then(({ x, y, placement, middlewareData }) => {
      if (state.floating !== floating || seq !== state.positionSeq) return
      const wasReady = floating.classList.contains('is-ready')
      floating.style.left = `${x}px`
      floating.style.top = `${y}px`
      floating.dataset.placement = placement

      if (arrowEl && state.arrowEl === arrowEl) {
        const arrowStyle = getArrowStyles(placement, middlewareData.arrow)
        arrowEl.style.left = arrowStyle.left ?? ''
        arrowEl.style.top = arrowStyle.top ?? ''
      }

      if (!wasReady) {
        // Flush initial placement offset before toggling `.is-ready` so the enter
        // transition starts from the resolved placement direction.
        void floating.offsetWidth
        floating.classList.add('is-ready')
      }
    })
    .catch(() => {})
}

function cancelLeaving(state: DirectiveState) {
  state.cancelLeave?.()
  state.cancelLeave = null
}

function removeFloating(floating: HTMLDivElement, immediate: boolean, state: DirectiveState) {
  if (immediate || typeof window === 'undefined' || !floating.classList.contains('is-ready')) {
    floating.remove()
    return
  }

  floating.classList.add('is-leaving')
  const rawDuration = window.getComputedStyle(floating).transitionDuration
  const durationMs = rawDuration.split(',').reduce((max, token) => {
    const trimmed = token.trim()
    const parsed = Number.parseFloat(trimmed)
    if (!Number.isFinite(parsed) || parsed <= 0) return max
    const ms = trimmed.endsWith('ms') ? parsed : parsed * 1000
    return Math.max(max, ms)
  }, 0)
  if (durationMs <= 0) {
    floating.remove()
    return
  }

  let removed = false
  const cleanup = () => {
    if (removed) return
    removed = true
    if (state.cancelLeave === cleanup) state.cancelLeave = null
    floating.removeEventListener('transitionend', handleEnd)
    clearTimeout(fallbackTimer)
    floating.remove()
  }
  const handleEnd = (event: TransitionEvent) => {
    if (event.target === floating) cleanup()
  }
  const fallbackTimer = setTimeout(cleanup, Math.ceil(durationMs) + 50)
  state.cancelLeave = cleanup
  floating.addEventListener('transitionend', handleEnd)
}

function hideNow(el: HTMLElement, state: DirectiveState, immediate = false) {
  if (state.showTimer !== undefined) {
    clearTimeout(state.showTimer)
    state.showTimer = undefined
  }
  if (state.hideTimer !== undefined) {
    clearTimeout(state.hideTimer)
    state.hideTimer = undefined
  }

  removeDescribedBy(el, state.id)

  state.stopAutoUpdate?.()
  state.stopAutoUpdate = undefined

  cancelLeaving(state)

  const floating = state.floating
  state.floating = null
  state.surfaceEl = null
  state.contentEl = null
  state.arrowEl = null

  if (floating) {
    removeFloating(floating, immediate, state)
  }

  if (activeElement === el) {
    activeElement = null
    syncEscapeListener()
  }
}

function display(el: HTMLElement, state: DirectiveState) {
  const options = state.options
  if (!options) return

  if (activeElement && activeElement !== el) {
    const previous = states.get(activeElement)
    if (previous) hideNow(activeElement, previous)
  }

  if (!state.floating) {
    if (typeof document === 'undefined') return
    cancelLeaving(state)

    const floating = document.createElement('div')
    floating.id = state.id
    floating.className = 'w-tooltip'
    floating.setAttribute('role', 'tooltip')

    const surfaceEl = document.createElement('div')
    surfaceEl.className = 'w-tooltip__surface'

    const contentEl = document.createElement('span')
    contentEl.className = 'w-tooltip__content'
    surfaceEl.appendChild(contentEl)
    floating.appendChild(surfaceEl)

    const theme = resolveTheme(el)
    if (theme) floating.setAttribute('data-theme', theme)

    document.body.appendChild(floating)
    state.floating = floating
    state.surfaceEl = surfaceEl
    state.contentEl = contentEl
  }

  const floating = state.floating
  if (!floating || !state.contentEl) return

  state.contentEl.textContent = options.content
  syncArrowElement(state, options.arrow)
  activeElement = el
  syncEscapeListener()
  addDescribedBy(el, state.id)

  state.stopAutoUpdate?.()
  state.stopAutoUpdate = autoUpdate(el, floating, () => updatePosition(el, state))
}

function scheduleHide(el: HTMLElement, state: DirectiveState) {
  if (state.showTimer !== undefined) {
    clearTimeout(state.showTimer)
    state.showTimer = undefined
  }
  if (state.hideTimer !== undefined) {
    clearTimeout(state.hideTimer)
    state.hideTimer = undefined
  }

  const delay = state.options?.hideDelay ?? 0
  if (delay > 0) {
    state.hideTimer = setTimeout(() => {
      state.hideTimer = undefined
      hideNow(el, state)
    }, delay)
  } else {
    hideNow(el, state)
  }
}

function scheduleShow(el: HTMLElement, state: DirectiveState) {
  if (state.suppressed || !state.options) return

  if (state.showTimer !== undefined) {
    clearTimeout(state.showTimer)
    state.showTimer = undefined
  }
  if (state.hideTimer !== undefined) {
    clearTimeout(state.hideTimer)
    state.hideTimer = undefined
  }

  const delay = state.options.showDelay
  if (delay > 0) {
    state.showTimer = setTimeout(() => {
      state.showTimer = undefined
      display(el, state)
    }, delay)
  } else {
    display(el, state)
  }
}

function createState(el: HTMLElement, value: TooltipDirectiveValue): DirectiveState {
  const state: DirectiveState = {
    options: isDisabled(value) ? null : normalize(value),
    floating: null,
    surfaceEl: null,
    contentEl: null,
    arrowEl: null,
    stopAutoUpdate: undefined,
    showTimer: undefined,
    hideTimer: undefined,
    originalTitle: el.getAttribute('title'),
    suppressed: false,
    id: `w-tooltip-${++uid}`,
    positionSeq: 0,
    cancelLeave: null,
    listeners: [],
  }

  if (state.options && state.originalTitle !== null) el.removeAttribute('title')

  const listeners: [string, EventListener][] = [
    [
      'pointerenter',
      () => {
        state.suppressed = false
        scheduleShow(el, state)
      },
    ],
    [
      'pointerleave',
      () => {
        state.suppressed = false
        scheduleHide(el, state)
      },
    ],
    [
      'focusin',
      () => {
        state.suppressed = false
        scheduleShow(el, state)
      },
    ],
    [
      'focusout',
      (event) => {
        const nextTarget = (event as FocusEvent).relatedTarget
        if (nextTarget instanceof Node && el.contains(nextTarget)) return
        state.suppressed = false
        scheduleHide(el, state)
      },
    ],
    [
      'keydown',
      (event) => {
        if ((event as KeyboardEvent).key !== 'Escape') return
        if (!state.floating && state.showTimer === undefined) return
        state.suppressed = true
        hideNow(el, state)
      },
    ],
  ]

  for (const [type, listener] of listeners) {
    el.addEventListener(type, listener)
  }
  state.listeners = listeners

  return state
}

export const vTooltip: Directive<HTMLElement, TooltipDirectiveValue> = {
  mounted(el, binding) {
    states.set(el, createState(el, binding.value))
  },
  updated(el, binding) {
    const state = states.get(el)
    if (!state) return

    const prevOptions = state.options
    state.options = isDisabled(binding.value) ? null : normalize(binding.value)

    if (!state.options) {
      hideNow(el, state, true)
      if (prevOptions !== null && state.originalTitle !== null) {
        el.setAttribute('title', state.originalTitle)
      }
      return
    }

    if (prevOptions === null) {
      state.originalTitle = el.getAttribute('title')
    }
    if (state.originalTitle !== null) el.removeAttribute('title')

    if (state.floating && state.contentEl) {
      state.contentEl.textContent = state.options.content
      syncArrowElement(state, state.options.arrow)
      const theme = resolveTheme(el)
      if (theme) state.floating.setAttribute('data-theme', theme)
      else state.floating.removeAttribute('data-theme')
      const needsReposition =
        !prevOptions ||
        prevOptions.placement !== state.options.placement ||
        prevOptions.offset !== state.options.offset ||
        prevOptions.arrow !== state.options.arrow ||
        prevOptions.content !== state.options.content
      if (needsReposition) {
        updatePosition(el, state)
      }
    }
  },
  beforeUnmount(el) {
    const state = states.get(el)
    if (!state) return

    for (const [type, listener] of state.listeners) {
      el.removeEventListener(type, listener)
    }
    state.listeners = []
    const hadOptions = state.options !== null
    state.options = null

    hideNow(el, state, true)

    if (hadOptions && state.originalTitle !== null) {
      el.setAttribute('title', state.originalTitle)
    }

    states.delete(el)
  },
}
