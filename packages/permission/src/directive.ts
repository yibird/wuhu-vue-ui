import { effectScope, shallowRef, watchEffect, type ObjectDirective, type ShallowRef } from 'vue'
import { PERMISSION_KEY } from './permissions'
import type {
  PermissionContext,
  PermissionDirectiveValue,
  PermissionMode,
  PermissionValue,
} from './types'

const originalDisplay = new WeakMap<HTMLElement, string>()

interface AppliedBinding {
  value: PermissionDirectiveValue
  instance: unknown
}

interface DirectiveState {
  binding: ShallowRef<AppliedBinding>
  stop: () => void
}

const directiveStates = new WeakMap<HTMLElement, DirectiveState>()

interface NormalizedDirectiveValue {
  value: PermissionValue
  mode: PermissionMode
}

function normalize(
  value: PermissionDirectiveValue | null | undefined,
): NormalizedDirectiveValue | null {
  if (value == null) return null
  if (typeof value === 'string' || Array.isArray(value)) {
    return { value, mode: 'all' }
  }
  return { value: value.value, mode: value.mode ?? 'all' }
}

function resolveAllowed(binding: AppliedBinding): boolean {
  const normalized = normalize(binding.value)
  if (!normalized) return false
  // `instance.provides` inherits from the app context, so this resolves both
  // `provide()` calls from ancestors and app-level `provide` options.
  const provides = (binding.instance as { $?: { provides?: Record<PropertyKey, unknown> } } | null)
    ?.$?.provides
  const context = provides?.[PERMISSION_KEY] as PermissionContext | undefined
  return context ? context.has(normalized.value, normalized.mode) : false
}

const SSR_HIDDEN_ATTR = 'data-w-permission-ssr-hidden'

function apply(el: HTMLElement, binding: AppliedBinding) {
  const allowed = resolveAllowed(binding)

  if (allowed) {
    const wasSsrHidden = el.hasAttribute(SSR_HIDDEN_ATTR)
    if (wasSsrHidden) el.removeAttribute(SSR_HIDDEN_ATTR)
    const previous = originalDisplay.get(el)
    if (previous !== undefined) {
      el.style.display = previous
      originalDisplay.delete(el)
    } else if (wasSsrHidden) {
      el.style.display = ''
    }
    return
  }

  if (el.hasAttribute(SSR_HIDDEN_ATTR)) {
    el.removeAttribute(SSR_HIDDEN_ATTR)
    if (!originalDisplay.has(el)) {
      originalDisplay.set(el, '')
    }
  } else if (!originalDisplay.has(el) || el.style.display !== 'none') {
    originalDisplay.set(el, el.style.display)
  }
  el.style.display = 'none'
}

/**
 * Hide an element when the current permission context denies the bound value.
 * The original inline `display` is restored when access is granted or the
 * element unmounts.
 */
export const vPermission: ObjectDirective<HTMLElement, PermissionDirectiveValue> = {
  getSSRProps(binding) {
    return resolveAllowed({ value: binding.value, instance: binding.instance })
      ? {}
      : { style: { display: 'none' }, [SSR_HIDDEN_ATTR]: '' }
  },
  mounted(el, binding) {
    // Track reactive permission sources so `display` also updates when the
    // provided permission set changes without a parent re-render. The binding
    // is mutable so the effect always reads the latest directive value.
    const state: DirectiveState = {
      binding: shallowRef({ value: binding.value, instance: binding.instance }),
      stop: () => {},
    }

    const scope = effectScope(true)
    scope.run(() => {
      watchEffect(() => apply(el, state.binding.value))
    })
    state.stop = () => scope.stop()
    directiveStates.set(el, state)
  },
  updated(el, binding) {
    const state = directiveStates.get(el)
    if (!state) {
      apply(el, { value: binding.value, instance: binding.instance })
      return
    }

    const prev = state.binding.value
    const nextBinding = { value: binding.value, instance: binding.instance }
    const allowed = resolveAllowed(nextBinding)
    const unchanged =
      prev.instance === binding.instance &&
      prev.value === binding.value &&
      (allowed
        ? !originalDisplay.has(el) && !el.hasAttribute(SSR_HIDDEN_ATTR)
        : el.style.display === 'none' && !el.hasAttribute(SSR_HIDDEN_ATTR))
    if (unchanged) return

    state.binding.value = nextBinding
  },
  beforeUnmount(el) {
    directiveStates.get(el)?.stop()
    directiveStates.delete(el)

    if (el.hasAttribute(SSR_HIDDEN_ATTR)) {
      el.removeAttribute(SSR_HIDDEN_ATTR)
    }

    const previous = originalDisplay.get(el)
    if (previous !== undefined) el.style.display = previous
    originalDisplay.delete(el)
  },
}
