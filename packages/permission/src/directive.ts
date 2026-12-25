import { effectScope, shallowRef, watchEffect, type ObjectDirective, type ShallowRef } from 'vue'
import { PERMISSION_KEY } from './permissions'
import type {
  PermissionContext,
  PermissionDirectiveValue,
  PermissionMode,
  PermissionValue,
} from './types'

interface AppliedBinding {
  value: PermissionDirectiveValue
  instance: unknown
}

interface DirectiveState {
  binding: ShallowRef<AppliedBinding>
  stop: () => void
}

const directiveStates = new WeakMap<HTMLElement, DirectiveState>()
const HIDDEN_ATTR = 'data-w-permission-hidden'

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

function apply(el: HTMLElement, binding: AppliedBinding) {
  if (resolveAllowed(binding)) {
    el.removeAttribute(HIDDEN_ATTR)
    return
  }
  el.setAttribute(HIDDEN_ATTR, '')
}

/**
 * Hide an element via `data-w-permission-hidden` when the current permission
 * context denies the bound value, leaving any authored inline `style.display`
 * untouched across SSR hydration, updates, and unmount.
 */
export const vPermission: ObjectDirective<HTMLElement, PermissionDirectiveValue> = {
  getSSRProps(binding) {
    if (resolveAllowed({ value: binding.value, instance: binding.instance })) {
      return {}
    }
    return { [HIDDEN_ATTR]: '' }
  },
  mounted(el, binding) {
    // Track reactive permission sources so visibility also updates when the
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
      allowed !== el.hasAttribute(HIDDEN_ATTR)
    if (unchanged) return

    state.binding.value = nextBinding
  },
  beforeUnmount(el) {
    directiveStates.get(el)?.stop()
    directiveStates.delete(el)
    el.removeAttribute(HIDDEN_ATTR)
  },
}
