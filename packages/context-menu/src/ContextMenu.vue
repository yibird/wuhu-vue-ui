<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useAttrs,
  useId,
  useSlots,
  watch,
  type ComponentPublicInstance,
  type CSSProperties,
} from 'vue'
import { useControllableState, useDismissable } from '@wuhu-vue-ui/core'
import ContextMenuItemsList from './ContextMenuItems.vue'
import type {
  ContextMenuActionItem,
  ContextMenuExpose,
  ContextMenuItem,
  ContextMenuProps,
} from './types'
import {
  anchorPointFromElement,
  clampRootMenuPosition,
  type MenuPosition,
} from './useContextMenuPosition'
import { getActionItems, hasActionableItems, useContextMenuTree } from './useContextMenuTree'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ContextMenuProps>(), {
  open: undefined,
  size: 'medium',
  closeOnSelect: true,
  restoreFocus: true,
  teleportTo: 'body',
})

const emit = defineEmits<{
  'update:open': [open: boolean]
  open: [details: { x: number; y: number }]
  select: [details: { item: ContextMenuItem }]
  close: []
}>()

defineSlots<{
  default?: () => unknown
}>()

const attrs = useAttrs()
const slots = useSlots()

const openState = useControllableState<boolean>({
  value: () => props.open,
  defaultValue: false,
  onChange: (value) => emit('update:open', value),
})
const isOpen = openState.value

const menuRef = shallowRef<HTMLElement | null>(null)
const submenuRefs = new Map<number, HTMLElement>()
const triggerEl = shallowRef<HTMLElement | null>(null)
const inheritedTheme = ref<string | undefined>(undefined)
const position = ref<MenuPosition>({ x: 0, y: 0 })
const rawPoint = ref<MenuPosition>({ x: 0, y: 0 })
const placement = ref<'bottom' | 'top'>('bottom')
const resolvedItems = shallowRef<ContextMenuItem[] | null>(null)
const baseId = useId()
let runId = 0
let unmounted = false

const menuItems = computed<ContextMenuItem[]>(() => {
  if (typeof props.items === 'function') return resolvedItems.value ?? []
  return props.items ?? []
})

const actionItems = computed(() => getActionItems(menuItems.value))
const hasCustomContent = computed(() => Boolean(slots.default))
const shouldRender = computed(
  () => isOpen.value && (hasCustomContent.value || actionItems.value.length > 0),
)

const menuStyle = computed<CSSProperties>(() => ({
  '--w-context-menu-x': `${position.value.x}px`,
  '--w-context-menu-y': `${position.value.y}px`,
  maxHeight: 'calc(100vh - 16px)',
}))

const restAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
})

function setSubmenuRef(el: Element | ComponentPublicInstance | null) {
  if (el instanceof HTMLElement) {
    const depth = Number(el.dataset.submenuDepth)
    if (Number.isInteger(depth) && depth >= 0) submenuRefs.set(depth, el)
    return
  }
  for (const [depth, panel] of submenuRefs) {
    if (!panel.isConnected) submenuRefs.delete(depth)
  }
}

function getPanelElement(level: number): HTMLElement | undefined {
  return level === 0 ? (menuRef.value ?? undefined) : submenuRefs.get(level - 1)
}

function syncInheritedTheme(target: HTMLElement | null) {
  if (typeof document === 'undefined') {
    inheritedTheme.value = undefined
    return
  }
  const themed = target?.closest('[data-w-theme], [data-theme], .dark')
  if (themed && themed !== document.documentElement) {
    if (themed.hasAttribute('data-w-theme')) {
      inheritedTheme.value = themed.getAttribute('data-w-theme') ?? undefined
    } else if (themed.hasAttribute('data-theme')) {
      inheritedTheme.value = themed.getAttribute('data-theme') ?? undefined
    } else if (themed.classList.contains('dark')) {
      inheritedTheme.value = 'dark'
    }
    return
  }
  inheritedTheme.value = undefined
}

function getAllPanelElements(): Element[] {
  const panels: Element[] = []
  if (menuRef.value) panels.push(menuRef.value)
  for (const panel of submenuRefs.values()) panels.push(panel)
  return panels
}

function getActiveElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.activeElement instanceof HTMLElement ? document.activeElement : null
}

function resolveItems(): ContextMenuItem[] {
  return typeof props.items === 'function' ? props.items() : (props.items ?? [])
}

function selectLeafItem(item: ContextMenuActionItem) {
  if (item.disabled) return
  emit('select', { item })
  if (props.closeOnSelect) closeWithRestore()
}

const tree = useContextMenuTree({
  rootItems: menuItems,
  baseId,
  getSubmenuElement: (depth) => submenuRefs.get(depth),
  getItemElement: (level, id) => {
    const panel = getPanelElement(level)
    return panel?.querySelector<HTMLElement>(`[id="${id}"]`) ?? undefined
  },
  onSelectLeaf: selectLeafItem,
})

function beginOpen(point: MenuPosition, items: ContextMenuItem[], trigger?: HTMLElement | null) {
  if (typeof props.items === 'function') resolvedItems.value = items
  if (trigger) triggerEl.value = trigger
  else if (!isOpen.value || !triggerEl.value) triggerEl.value = getActiveElement()
  syncInheritedTheme(triggerEl.value)
  rawPoint.value = { x: point.x, y: point.y }
  position.value = { x: point.x, y: point.y }
  placement.value = 'bottom'
  tree.reset()

  const wasOpen = isOpen.value
  openState.setValue(true)
  // Already-open menus do not re-trigger the watch, so schedule explicitly and replay enter motion.
  if (wasOpen) scheduleOpen(true)
}

function openMenu(event: MouseEvent, trigger?: HTMLElement | null) {
  const items = resolveItems()
  if (!hasCustomContent.value && !hasActionableItems(items)) return false
  event.preventDefault()

  const resolvedTrigger =
    trigger ??
    (event.currentTarget instanceof HTMLElement ? event.currentTarget : getActiveElement())

  // Shift+F10 and the context-menu key report (0, 0). Anchor to the trigger
  // instead of the viewport corner.
  const point =
    event.clientX === 0 && event.clientY === 0
      ? anchorPointFromElement(resolvedTrigger)
      : { x: event.clientX, y: event.clientY }

  beginOpen(point, items, resolvedTrigger)
  return true
}

function close() {
  closeInternal()
}

function closeInternal() {
  if (!isOpen.value) return
  runId++
  menuRef.value?.classList.remove('w-context-menu--reopen')
  openState.setValue(false)
  tree.reset()
}

function closeWithRestore() {
  closeInternal()
  nextTick(() => {
    if (isOpen.value) return
    const target = triggerEl.value
    if (props.restoreFocus && target?.isConnected) target.focus()
  })
}

function clampPosition() {
  const menu = menuRef.value
  if (!menu) return
  const clamped = clampRootMenuPosition(position.value, menu)
  position.value = clamped
  placement.value = clamped.y < rawPoint.value.y - 4 ? 'top' : 'bottom'
}

function replayOpenAnimation() {
  const menu = menuRef.value
  if (!menu) return
  menu.classList.remove('w-context-menu--reopen')
  menu.classList.add('w-context-menu--reopen')
  if (typeof menu.getAnimations === 'function') {
    for (const animation of menu.getAnimations()) {
      animation.cancel()
      animation.play()
    }
    return
  }
  requestAnimationFrame(() => {
    if (menu === menuRef.value) {
      menu.classList.remove('w-context-menu--reopen')
      menu.classList.add('w-context-menu--reopen')
    }
  })
}

function handleAnimationEnd(event: AnimationEvent) {
  if (event.target === menuRef.value) {
    menuRef.value?.classList.remove('w-context-menu--reopen')
  }
}

function focusMenu() {
  menuRef.value?.focus()
}

function scheduleOpen(replay = false) {
  if (typeof props.items === 'function' && resolvedItems.value === null) {
    resolvedItems.value = props.items()
  }
  const id = ++runId
  nextTick(() => {
    if (unmounted || id !== runId || !shouldRender.value) return
    if (!triggerEl.value) triggerEl.value = getActiveElement()
    syncInheritedTheme(triggerEl.value)
    clampPosition()
    if (replay) replayOpenAnimation()
    focusMenu()
    emit('open', {
      x: position.value.x,
      y: position.value.y,
    })
  })
}

watch(isOpen, (open) => {
  if (open) {
    scheduleOpen()
    return
  }

  resolvedItems.value = null
  tree.reset()
  emit('close')
})

useDismissable({
  enabled: isOpen,
  ignore: getAllPanelElements,
  resize: true,
  scroll: true,
  onDismiss: (reason, event) => {
    if (reason === 'escape') {
      event?.preventDefault()
      if (tree.closeDeepestSubmenu()) return
      closeWithRestore()
      return
    }
    closeInternal()
  },
})

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Tab') {
    const target = triggerEl.value
    closeInternal()
    if (props.restoreFocus && target?.isConnected) target.focus()
    return
  }
  tree.handleKeydown(event)
}

function submenuStyle(depth: number, pos: MenuPosition): CSSProperties {
  return {
    '--w-context-menu-x': `${pos.x}px`,
    '--w-context-menu-y': `${pos.y}px`,
    '--w-context-menu-level': String(depth + 1),
    maxHeight: 'calc(100vh - 16px)',
  }
}

onMounted(() => {
  if (isOpen.value) {
    scheduleOpen()
  }
})

onBeforeUnmount(() => {
  unmounted = true
  runId++
  submenuRefs.clear()
})

defineExpose<ContextMenuExpose>({
  open: openMenu,
  close,
  focus: focusMenu,
  get isOpen() {
    return isOpen.value
  },
})
</script>

<template>
  <Teleport
    :to="props.teleportTo === false ? 'body' : props.teleportTo || 'body'"
    :disabled="props.teleportTo === false"
  >
    <Transition name="w-context-menu">
      <div
        v-if="shouldRender"
        ref="menuRef"
        aria-label="上下文菜单"
        v-bind="restAttrs"
        class="w-context-menu"
        :class="[`w-context-menu--${props.size}`, attrs.class, props.classes?.root]"
        :style="[menuStyle, attrs.style, props.styles?.root]"
        :data-placement="placement"
        :data-w-theme="inheritedTheme"
        role="menu"
        aria-orientation="vertical"
        :aria-activedescendant="tree.activeItemIdAt(0)"
        tabindex="-1"
        @animationend="handleAnimationEnd"
        @keydown="handleKeydown"
        @pointerenter="tree.handlePanelPointerEnter(0)"
        @contextmenu.prevent.stop
        @pointerdown.stop
        @click.stop
      >
        <slot>
          <ContextMenuItemsList
            :items="menuItems"
            :level="0"
            :active-index="tree.rootActiveIndex.value"
            :open-submenu-key="tree.openSubmenuKeyAt(0)"
            :get-item-id="tree.itemId"
            :classes="props.classes"
            :styles="props.styles"
            @item-enter="tree.handleItemPointerEnter"
            @item-select="tree.activateItem"
          />
        </slot>
      </div>
    </Transition>

    <template v-if="shouldRender">
      <Transition
        v-for="(submenu, depth) in tree.submenus.value"
        :key="`${depth}-${String(submenu.parentKey)}`"
        name="w-context-menu-sub"
        appear
      >
        <div
          :ref="setSubmenuRef"
          :data-submenu-depth="depth"
          :data-w-theme="inheritedTheme"
          class="w-context-menu w-context-menu--submenu"
          :class="[`w-context-menu--${props.size}`, props.classes?.root, props.classes?.submenu]"
          :style="[
            submenuStyle(depth, submenu.position),
            props.styles?.root,
            props.styles?.submenu,
          ]"
          :data-side="submenu.side"
          role="menu"
          aria-orientation="vertical"
          :aria-label="submenu.label"
          :aria-activedescendant="tree.activeItemIdAt(depth + 1)"
          tabindex="-1"
          @keydown="handleKeydown"
          @pointerenter="tree.handlePanelPointerEnter(depth + 1)"
          @contextmenu.prevent.stop
          @pointerdown.stop
          @click.stop
        >
          <ContextMenuItemsList
            :items="submenu.items"
            :level="depth + 1"
            :active-index="submenu.activeIndex"
            :open-submenu-key="tree.openSubmenuKeyAt(depth + 1)"
            :get-item-id="tree.itemId"
            :classes="props.classes"
            :styles="props.styles"
            @item-enter="tree.handleItemPointerEnter"
            @item-select="tree.activateItem"
          />
        </div>
      </Transition>
    </template>
  </Teleport>
</template>
