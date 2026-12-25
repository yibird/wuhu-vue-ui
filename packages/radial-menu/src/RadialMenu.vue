<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  toRaw,
  useId,
  useSlots,
  watch,
  type CSSProperties,
} from 'vue'
import type {
  RadialMenuActiveDetails,
  RadialMenuExpose,
  RadialMenuHubSlotProps,
  RadialMenuItemSlotProps,
  RadialMenuOpenDetails,
  RadialMenuProps,
  RadialMenuSelectDetails,
  RadialMenuSubItemSlotProps,
} from './types'
import { useRadialMenu } from './useRadialMenu'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<RadialMenuProps>(), {
  open: undefined,
  x: undefined,
  y: undefined,
  trigger: 'contextmenu',
  inline: false,
  size: 'medium',
  hubSize: undefined,
  subRingWidth: undefined,
  gap: 4,
  cornerRadius: 10,
  startAngle: -90,
  defaultActiveKey: undefined,
  closeOnSelect: true,
  defaultTitle: '快捷操作',
  defaultDescription: '选择一项',
  theme: 'auto',
  teleportTo: 'body',
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  open: [details: RadialMenuOpenDetails]
  close: []
  select: [details: RadialMenuSelectDetails]
  'active-change': [details: RadialMenuActiveDetails]
}>()

defineSlots<{
  default?: () => unknown
  hub?: (props: RadialMenuHubSlotProps) => unknown
  item?: (props: RadialMenuItemSlotProps) => unknown
  'sub-item'?: (props: RadialMenuSubItemSlotProps) => unknown
}>()

const slots = useSlots()
const triggerRef = shallowRef<HTMLElement | null>(null)
const wheelRef = shallowRef<HTMLElement | null>(null)
const detectedTheme = ref<'light' | 'dark' | null>(null)
let previousFocusEl: HTMLElement | null = null
let unmounted = false
const uid = useId()
const activeGradientId = `w-radial-active-${uid}`
const activeGradientStyle: CSSProperties = { fill: `url(#${activeGradientId})` }

const {
  isVisible,
  position,
  canvasSize,
  center,
  primaryOuterRadius,
  resolvedHubSize,
  currentItems,
  primarySectors,
  subRing,
  subItems,
  activeIndex,
  activeSubIndex,
  activeItem,
  activeSubItem,
  canGoBack,
  depth,
  breadcrumb,
  levelKey,
  drillDirection,
  indicatorPath,
  hubTitle,
  hubDescription,
  open,
  openAtEvent,
  close,
  goBack,
  resetLevel,
  handleHubClick,
  selectPrimary,
  selectSub,
  handleWheelPointerEnter,
  handleWheelPointerMove,
  handleWheelPointerLeave,
  handleSectorEnter,
  handleSubSectorEnter,
  handleHubEnter,
  handleKeydown,
} = useRadialMenu(props, emit, wheelRef)

function detectScopedTheme(anchor?: Element | null) {
  if (typeof document === 'undefined' || props.theme !== 'auto' || props.inline) {
    detectedTheme.value = null
    return
  }
  const start = anchor ?? triggerRef.value
  if (!start) {
    detectedTheme.value = null
    return
  }
  const themed = start.closest('[data-theme], .dark')
  if (!themed || themed === document.documentElement) {
    detectedTheme.value = null
    return
  }
  const dataTheme = themed.getAttribute('data-theme')
  if (dataTheme === 'dark' || dataTheme === 'light') {
    detectedTheme.value = dataTheme
    return
  }
  detectedTheme.value = themed.classList.contains('dark') ? 'dark' : null
}

function captureFocus() {
  if (typeof document === 'undefined' || props.inline) return
  const active = document.activeElement
  if (active instanceof HTMLElement && !wheelRef.value?.contains(active)) {
    previousFocusEl = active
  }
}

function focusFloatingWheel() {
  if (props.inline) return
  void nextTick(() => {
    if (unmounted || props.inline || !isVisible.value) return
    wheelRef.value?.focus({ preventScroll: true })
  })
}

function restorePreviousFocus() {
  const target = previousFocusEl
  previousFocusEl = null
  if (unmounted || props.inline || isVisible.value) return
  if (target?.isConnected) target.focus({ preventScroll: true })
}

watch(
  [isVisible, () => props.theme, () => props.inline],
  ([visible, , inline], prev) => {
    if (visible) detectScopedTheme()
    if (!inline) {
      const wasVisible = prev?.[0] ?? false
      if (visible && !wasVisible) {
        captureFocus()
        focusFloatingWheel()
      } else if (!visible && wasVisible) {
        void nextTick(restorePreviousFocus)
      }
    }
  },
  { immediate: true },
)

onMounted(() => {
  if (!props.inline && isVisible.value) {
    captureFocus()
    focusFloatingWheel()
  }
})

onBeforeUnmount(() => {
  unmounted = true
  previousFocusEl = null
})

const teleportTarget = computed<string | HTMLElement>(() =>
  props.teleportTo === false ? 'body' : props.teleportTo || 'body',
)

const teleportDisabled = computed<boolean>(() => props.inline || props.teleportTo === false)

const themeClass = computed<string | null>(() => {
  if (props.theme === 'dark') return 'is-dark'
  if (props.theme === 'light') return 'is-light'
  if (detectedTheme.value === 'dark') return 'is-dark'
  if (detectedTheme.value === 'light') return 'is-light'
  return null
})

const drillClass = computed<string | null>(() => {
  if (drillDirection.value === 'forward') return 'is-drill-forward'
  if (drillDirection.value === 'back') return 'is-drill-back'
  return null
})

const ENTER_STEP_MS = 32
const ENTER_ITEM_MS = 180
const LEAVE_STEP_MS = 26
const LEAVE_ITEM_MS = 145

const totalEnterMs = computed(() => {
  const count = Math.max(1, currentItems.value.length)
  return 20 + (count - 1) * ENTER_STEP_MS + ENTER_ITEM_MS
})

const totalLeaveMs = computed(() => {
  const count = Math.max(1, currentItems.value.length)
  return (count - 1) * LEAVE_STEP_MS + LEAVE_ITEM_MS + 30
})

const wheelStyle = computed<CSSProperties>(() => {
  const sizePx = `${canvasSize.value}px`
  const timingVars = {
    '--w-radial-enter-total': `${totalEnterMs.value}ms`,
    '--w-radial-leave-total': `${totalLeaveMs.value}ms`,
    '--w-radial-hub-leave-delay': `${Math.max(0, (currentItems.value.length - 1) * 18)}ms`,
  } as CSSProperties

  if (props.inline) {
    return {
      ...timingVars,
      width: sizePx,
      height: sizePx,
    }
  }
  return {
    ...timingVars,
    width: sizePx,
    height: sizePx,
    left: `${position.value.x}px`,
    top: `${position.value.y}px`,
  }
})

const hubStyle = computed<CSSProperties>(() => ({
  width: `${resolvedHubSize.value}px`,
  height: `${resolvedHubSize.value}px`,
  left: `${center.value}px`,
  top: `${center.value}px`,
}))

const primaryEntries = computed(() => {
  const items = currentItems.value
  const sectors = primarySectors.value
  const count = Math.min(items.length, sectors.length)
  const c = center.value
  const origin = `${c}px ${c}px`
  return Array.from({ length: count }, (_, idx) => {
    const item = items[idx]!
    const sector = sectors[idx]!
    const revIdx = Math.max(0, count - 1 - idx)
    const pullX = Number(((c - sector.contentCenter.x) * 0.34).toFixed(2))
    const pullY = Number(((c - sector.contentCenter.y) * 0.34).toFixed(2))
    const isStrIcon = typeof item.icon === 'string'
    return {
      item,
      idx,
      id: `${uid}-sector-${idx}`,
      key: String(item.key),
      path: sector.path,
      hasChildren: Boolean(item.children && item.children.length > 0),
      isStringIcon: isStrIcon,
      rawIcon: isStrIcon || item.icon === undefined ? undefined : toRaw(item.icon),
      iconColorStyle: item.iconColor ? { color: item.iconColor } : undefined,
      sectorStyle: {
        transformOrigin: origin,
        '--w-radial-idx': String(idx),
        '--w-radial-rev-idx': String(revIdx),
      } as CSSProperties,
      contentStyle: {
        left: `${sector.contentCenter.x}px`,
        top: `${sector.contentCenter.y}px`,
        '--w-radial-idx': String(idx),
        '--w-radial-rev-idx': String(revIdx),
        '--w-radial-pull-x': `${pullX}px`,
        '--w-radial-pull-y': `${pullY}px`,
      } as CSSProperties,
    }
  })
})

const subEntries = computed(() => {
  const ring = subRing.value
  const items = subItems.value
  if (!ring || items.length === 0) return []
  const count = Math.min(items.length, ring.sectors.length)
  const c = center.value
  const origin = `${c}px ${c}px`
  return Array.from({ length: count }, (_, idx) => {
    const item = items[idx]!
    const sector = ring.sectors[idx]!
    const revIdx = Math.max(0, count - 1 - idx)
    const isStrIcon = typeof item.icon === 'string'
    return {
      item,
      idx,
      id: `${uid}-sub-${idx}`,
      key: String(item.key),
      path: sector.path,
      hasChildren: Boolean(item.children && item.children.length > 0),
      isStringIcon: isStrIcon,
      rawIcon: isStrIcon || item.icon === undefined ? undefined : toRaw(item.icon),
      swatchStyle: item.swatch ? { fill: item.swatch } : undefined,
      iconColorStyle: item.iconColor ? { color: item.iconColor } : undefined,
      sectorStyle: {
        transformOrigin: origin,
        '--w-radial-sub-idx': String(idx),
        '--w-radial-sub-rev-idx': String(revIdx),
      } as CSSProperties,
      contentStyle: {
        left: `${sector.contentCenter.x}px`,
        top: `${sector.contentCenter.y}px`,
        '--w-radial-sub-idx': String(idx),
        '--w-radial-sub-rev-idx': String(revIdx),
      } as CSSProperties,
    }
  })
})

const activeDescendantId = computed<string | undefined>(() => {
  if (activeSubIndex.value >= 0 && activeSubIndex.value < subEntries.value.length) {
    return subEntries.value[activeSubIndex.value]?.id
  }
  if (activeIndex.value >= 0 && activeIndex.value < primaryEntries.value.length) {
    return primaryEntries.value[activeIndex.value]?.id
  }
  return undefined
})

function handleTriggerContextMenu(event: MouseEvent) {
  if (props.trigger !== 'contextmenu') return
  detectScopedTheme(event.currentTarget instanceof Element ? event.currentTarget : null)
  openAtEvent(event)
}

function handleTriggerClick(event: MouseEvent) {
  if (props.trigger !== 'click') return
  detectScopedTheme(event.currentTarget instanceof Element ? event.currentTarget : null)
  openAtEvent(event)
}

defineExpose<RadialMenuExpose>({
  open,
  openAtEvent,
  close,
  goBack,
  resetLevel,
})
</script>

<template>
  <div
    v-if="slots.default"
    ref="triggerRef"
    class="w-radial-menu__trigger"
    @contextmenu="handleTriggerContextMenu"
    @click="handleTriggerClick"
  >
    <slot />
  </div>

  <Teleport :to="teleportTarget" :disabled="teleportDisabled">
    <Transition name="w-radial-menu-pop">
      <div
        v-if="isVisible"
        ref="wheelRef"
        aria-label="径向菜单"
        v-bind="$attrs"
        class="w-radial-menu"
        :class="[
          themeClass,
          `w-radial-menu--${size}`,
          { 'is-inline': inline, 'is-floating': !inline, 'is-drilled': canGoBack },
        ]"
        :style="wheelStyle"
        role="menu"
        :aria-activedescendant="activeDescendantId"
        :tabindex="inline ? 0 : -1"
        @pointerenter="handleWheelPointerEnter"
        @pointermove="handleWheelPointerMove"
        @pointerleave="handleWheelPointerLeave"
        @keydown="inline ? handleKeydown($event) : undefined"
        @contextmenu.prevent
      >
        <svg
          class="w-radial-menu__svg"
          :width="canvasSize"
          :height="canvasSize"
          :viewBox="`0 0 ${canvasSize} ${canvasSize}`"
        >
          <defs>
            <linearGradient :id="activeGradientId" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" class="w-radial-menu__grad-start" />
              <stop offset="100%" class="w-radial-menu__grad-end" />
            </linearGradient>
          </defs>

          <circle
            class="w-radial-menu__hit"
            :cx="center"
            :cy="center"
            :r="primaryOuterRadius"
            fill="transparent"
          />

          <!-- Secondary outer sub-ring -->
          <g
            v-if="subEntries.length > 0 && activeItem"
            :key="`${levelKey}-${String(activeItem.key)}`"
            class="w-radial-menu__sub-ring"
          >
            <g
              v-for="entry in subEntries"
              :id="entry.id"
              :key="entry.key"
              class="w-radial-menu__sub-sector"
              :class="{
                'is-active': activeSubIndex === entry.idx,
                'is-swatch': Boolean(entry.item.swatch),
                'is-checked': Boolean(entry.item.checked),
                'is-disabled': Boolean(entry.item.disabled),
                'has-children': entry.hasChildren,
              }"
              :style="entry.sectorStyle"
              role="menuitem"
              :aria-label="entry.item.label"
              :aria-haspopup="entry.hasChildren ? 'menu' : undefined"
              :aria-disabled="entry.item.disabled ? 'true' : undefined"
              @pointerenter="handleSubSectorEnter(entry.idx)"
              @click.stop="selectSub(entry.idx)"
            >
              <path class="w-radial-menu__sub-path" :d="entry.path" :style="entry.swatchStyle" />
            </g>
          </g>

          <!-- Primary ring -->
          <g
            :key="levelKey"
            class="w-radial-menu__ring"
            :class="drillClass"
            :style="{ transformOrigin: `${center}px ${center}px` }"
          >
            <g
              v-for="entry in primaryEntries"
              :id="entry.id"
              :key="entry.key"
              class="w-radial-menu__sector"
              :class="{
                'is-active': activeIndex === entry.idx,
                'is-disabled': Boolean(entry.item.disabled),
                'has-children': entry.hasChildren,
              }"
              :style="entry.sectorStyle"
              role="menuitem"
              :aria-label="entry.item.label"
              :aria-haspopup="entry.hasChildren ? 'menu' : undefined"
              :aria-expanded="entry.hasChildren ? activeIndex === entry.idx : undefined"
              :aria-disabled="entry.item.disabled ? 'true' : undefined"
              @pointerenter="handleSectorEnter(entry.idx)"
              @click.stop="selectPrimary(entry.idx)"
            >
              <path
                class="w-radial-menu__sector-path"
                :d="entry.path"
                :style="activeIndex === entry.idx ? activeGradientStyle : undefined"
              />
            </g>
          </g>

          <!-- Glowing hub-rim indicator pointing at active primary sector -->
          <g v-if="indicatorPath" class="w-radial-menu__indicator-group" aria-hidden="true">
            <path class="w-radial-menu__indicator-glow" :d="indicatorPath" />
            <path class="w-radial-menu__indicator" :d="indicatorPath" />
          </g>
        </svg>

        <!-- Primary sector HTML content overlay -->
        <div class="w-radial-menu__overlay" aria-hidden="true">
          <div
            :key="levelKey"
            class="w-radial-menu__ring-overlay"
            :class="drillClass"
            :style="{ transformOrigin: `${center}px ${center}px` }"
          >
            <div
              v-for="entry in primaryEntries"
              :key="entry.key"
              class="w-radial-menu__item-content"
              :class="{
                'is-active': activeIndex === entry.idx,
                'is-disabled': Boolean(entry.item.disabled),
              }"
              :style="entry.contentStyle"
            >
              <slot
                name="item"
                :item="entry.item"
                :index="entry.idx"
                :active="activeIndex === entry.idx"
                :has-children="entry.hasChildren"
              >
                <span
                  v-if="entry.item.icon !== undefined"
                  class="w-radial-menu__icon"
                  :style="activeIndex !== entry.idx ? entry.iconColorStyle : undefined"
                >
                  <span v-if="entry.isStringIcon">{{ entry.item.icon }}</span>
                  <component :is="entry.rawIcon" v-else />
                </span>
                <span class="w-radial-menu__label">{{ entry.item.label }}</span>
              </slot>
            </div>
          </div>

          <!-- Secondary sub-ring HTML content overlay -->
          <template v-if="subEntries.length > 0 && activeItem">
            <div
              v-for="entry in subEntries"
              :key="`sub-${levelKey}-${String(activeItem.key)}-${entry.key}`"
              class="w-radial-menu__sub-content"
              :class="{
                'is-active': activeSubIndex === entry.idx,
                'is-swatch': Boolean(entry.item.swatch),
                'is-disabled': Boolean(entry.item.disabled),
                'has-children': entry.hasChildren,
              }"
              :style="entry.contentStyle"
            >
              <slot
                name="sub-item"
                :item="entry.item"
                :parent="activeItem"
                :index="entry.idx"
                :active="activeSubIndex === entry.idx"
                :has-children="entry.hasChildren"
              >
                <svg
                  v-if="entry.item.checked"
                  class="w-radial-menu__check"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3.5 8.5L6.5 11.5L12.5 4.5"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <span
                  v-else-if="entry.item.icon !== undefined"
                  class="w-radial-menu__sub-icon"
                  :style="entry.iconColorStyle"
                >
                  <span v-if="entry.isStringIcon">{{ entry.item.icon }}</span>
                  <component :is="entry.rawIcon" v-else />
                </span>
                <span v-else-if="!entry.item.swatch" class="w-radial-menu__sub-label">
                  {{ entry.item.label }}
                </span>
                <span v-if="entry.hasChildren" class="w-radial-menu__sub-more" aria-hidden="true" />
              </slot>
            </div>
          </template>
        </div>

        <!-- Center hub -->
        <button
          type="button"
          class="w-radial-menu__hub"
          :class="{ 'is-back': canGoBack }"
          :style="hubStyle"
          :aria-label="canGoBack ? '返回上级菜单' : inline ? '清除选中' : '关闭径向菜单'"
          @pointerenter="handleHubEnter"
          @click.stop="handleHubClick"
        >
          <slot
            name="hub"
            :active-item="activeItem"
            :active-sub-item="activeSubItem"
            :title="hubTitle"
            :description="hubDescription"
            :can-go-back="canGoBack"
            :depth="depth"
            :breadcrumb="breadcrumb"
            :go-back="goBack"
            :close="close"
          >
            <svg
              v-if="canGoBack && !activeItem"
              class="w-radial-menu__hub-back"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 3.5L5.5 8L10 12.5"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <span v-if="hubDescription" class="w-radial-menu__hub-desc">{{ hubDescription }}</span>
            <span class="w-radial-menu__hub-title">{{ hubTitle }}</span>
          </slot>
        </button>
      </div>
    </Transition>
  </Teleport>
</template>
