<script setup lang="ts">
import { computed, ref, useId, useSlots, type CSSProperties } from 'vue'
import type {
  RadialMenuActiveDetails,
  RadialMenuExpose,
  RadialMenuHubSlotProps,
  RadialMenuItem,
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
  showShortcuts: true,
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
const wheelRef = ref<HTMLElement | null>(null)
const uid = useId()
const activeGradientId = `w-radial-active-${uid}`
const glowFilterId = `w-radial-glow-${uid}`

const {
  isVisible,
  position,
  canvasSize,
  center,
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
  resolveShortcut,
  open,
  openAtEvent,
  close,
  goBack,
  resetLevel,
  handleHubClick,
  selectPrimary,
  selectSub,
  handleWheelPointerMove,
  handleWheelPointerLeave,
  handleSectorEnter,
  handleSubSectorEnter,
  handleHubEnter,
  handleKeydown,
} = useRadialMenu(props, emit, wheelRef)

const teleportTarget = computed<string | HTMLElement>(() =>
  props.teleportTo === false ? 'body' : props.teleportTo || 'body',
)

const teleportDisabled = computed<boolean>(() => props.inline || props.teleportTo === false)

const themeClass = computed<string | null>(() => {
  if (props.theme === 'dark') return 'is-dark'
  if (props.theme === 'light') return 'is-light'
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

function sectorGroupStyle(idx: number): CSSProperties {
  const revIdx = Math.max(0, currentItems.value.length - 1 - idx)
  return {
    transformOrigin: `${center.value}px ${center.value}px`,
    '--w-radial-idx': String(idx),
    '--w-radial-rev-idx': String(revIdx),
  } as CSSProperties
}

function itemContentStyle(idx: number, x: number, y: number): CSSProperties {
  const revIdx = Math.max(0, currentItems.value.length - 1 - idx)
  const pullX = Number(((center.value - x) * 0.34).toFixed(2))
  const pullY = Number(((center.value - y) * 0.34).toFixed(2))
  return {
    left: `${x}px`,
    top: `${y}px`,
    '--w-radial-idx': String(idx),
    '--w-radial-rev-idx': String(revIdx),
    '--w-radial-pull-x': `${pullX}px`,
    '--w-radial-pull-y': `${pullY}px`,
  } as CSSProperties
}

function subSectorStyle(idx: number): CSSProperties {
  const revIdx = Math.max(0, subItems.value.length - 1 - idx)
  return {
    transformOrigin: `${center.value}px ${center.value}px`,
    '--w-radial-sub-idx': String(idx),
    '--w-radial-sub-rev-idx': String(revIdx),
  } as CSSProperties
}

function subContentStyle(idx: number, x: number, y: number): CSSProperties {
  const revIdx = Math.max(0, subItems.value.length - 1 - idx)
  return {
    left: `${x}px`,
    top: `${y}px`,
    '--w-radial-sub-idx': String(idx),
    '--w-radial-sub-rev-idx': String(revIdx),
  } as CSSProperties
}

function handleTriggerContextMenu(event: MouseEvent) {
  if (props.trigger !== 'contextmenu') return
  openAtEvent(event)
}

function handleTriggerClick(event: MouseEvent) {
  if (props.trigger !== 'click') return
  openAtEvent(event)
}

function hasChildren(item: RadialMenuItem): boolean {
  return Boolean(item.children && item.children.length > 0)
}

function isStringIcon(icon: RadialMenuItem['icon']): icon is string {
  return typeof icon === 'string'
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
        :tabindex="inline ? 0 : undefined"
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
          aria-hidden="true"
        >
          <defs>
            <linearGradient :id="activeGradientId" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" class="w-radial-menu__grad-start" />
              <stop offset="100%" class="w-radial-menu__grad-end" />
            </linearGradient>
            <filter :id="glowFilterId" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <!-- Secondary outer sub-ring -->
          <g
            v-if="subRing && subItems.length > 0 && activeItem"
            :key="`${levelKey}-${String(activeItem.key)}`"
            class="w-radial-menu__sub-ring"
          >
            <g
              v-for="(sector, idx) in subRing.sectors"
              :key="String(subItems[idx]!.key)"
              class="w-radial-menu__sub-sector"
              :class="{
                'is-active': activeSubIndex === idx,
                'is-swatch': Boolean(subItems[idx]!.swatch),
                'is-checked': Boolean(subItems[idx]!.checked),
                'is-disabled': Boolean(subItems[idx]!.disabled),
                'has-children': hasChildren(subItems[idx]!),
              }"
              :style="subSectorStyle(idx)"
              role="menuitem"
              :aria-label="subItems[idx]!.label"
              :aria-haspopup="hasChildren(subItems[idx]!) ? 'menu' : undefined"
              :aria-disabled="subItems[idx]!.disabled ? 'true' : undefined"
              @pointerenter="handleSubSectorEnter(idx)"
              @click.stop="selectSub(idx)"
            >
              <path
                class="w-radial-menu__sub-path"
                :d="sector.path"
                :style="subItems[idx]!.swatch ? { fill: subItems[idx]!.swatch } : undefined"
              />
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
              v-for="(sector, idx) in primarySectors"
              :key="String(currentItems[idx]!.key)"
              class="w-radial-menu__sector"
              :class="{
                'is-active': activeIndex === idx,
                'is-disabled': Boolean(currentItems[idx]!.disabled),
                'has-children': hasChildren(currentItems[idx]!),
              }"
              :style="sectorGroupStyle(idx)"
              role="menuitem"
              :aria-label="currentItems[idx]!.label"
              :aria-haspopup="hasChildren(currentItems[idx]!) ? 'menu' : undefined"
              :aria-expanded="hasChildren(currentItems[idx]!) ? activeIndex === idx : undefined"
              :aria-disabled="currentItems[idx]!.disabled ? 'true' : undefined"
              @pointerenter="handleSectorEnter(idx)"
              @click.stop="selectPrimary(idx)"
            >
              <path
                class="w-radial-menu__sector-path"
                :d="sector.path"
                :style="activeIndex === idx ? { fill: `url(#${activeGradientId})` } : undefined"
              />
              <text
                v-if="showShortcuts && resolveShortcut(currentItems[idx]!, idx)"
                class="w-radial-menu__badge"
                :x="sector.badgePoint.x"
                :y="sector.badgePoint.y"
                text-anchor="middle"
                dominant-baseline="central"
              >
                {{ resolveShortcut(currentItems[idx]!, idx) }}
              </text>
            </g>
          </g>

          <!-- Glowing hub-rim indicator pointing at active primary sector -->
          <path
            v-if="indicatorPath"
            class="w-radial-menu__indicator"
            :d="indicatorPath"
            :filter="`url(#${glowFilterId})`"
          />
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
              v-for="(sector, idx) in primarySectors"
              :key="String(currentItems[idx]!.key)"
              class="w-radial-menu__item-content"
              :class="{
                'is-active': activeIndex === idx,
                'is-disabled': Boolean(currentItems[idx]!.disabled),
              }"
              :style="itemContentStyle(idx, sector.contentCenter.x, sector.contentCenter.y)"
            >
              <slot
                name="item"
                :item="currentItems[idx]!"
                :index="idx"
                :active="activeIndex === idx"
                :has-children="hasChildren(currentItems[idx]!)"
              >
                <span
                  v-if="currentItems[idx]!.icon !== undefined"
                  class="w-radial-menu__icon"
                  :style="
                    activeIndex !== idx && currentItems[idx]!.iconColor
                      ? { color: currentItems[idx]!.iconColor }
                      : undefined
                  "
                >
                  <span v-if="isStringIcon(currentItems[idx]!.icon)">{{
                    currentItems[idx]!.icon
                  }}</span>
                  <component :is="currentItems[idx]!.icon" v-else />
                </span>
                <span class="w-radial-menu__label">{{ currentItems[idx]!.label }}</span>
              </slot>
            </div>
          </div>

          <!-- Secondary sub-ring HTML content overlay -->
          <template v-if="subRing && subItems.length > 0 && activeItem">
            <div
              v-for="(sector, idx) in subRing.sectors"
              :key="`sub-${levelKey}-${String(activeItem.key)}-${String(subItems[idx]!.key)}`"
              class="w-radial-menu__sub-content"
              :class="{
                'is-active': activeSubIndex === idx,
                'is-swatch': Boolean(subItems[idx]!.swatch),
                'is-disabled': Boolean(subItems[idx]!.disabled),
                'has-children': hasChildren(subItems[idx]!),
              }"
              :style="subContentStyle(idx, sector.contentCenter.x, sector.contentCenter.y)"
            >
              <slot
                name="sub-item"
                :item="subItems[idx]!"
                :parent="activeItem"
                :index="idx"
                :active="activeSubIndex === idx"
                :has-children="hasChildren(subItems[idx]!)"
              >
                <svg
                  v-if="subItems[idx]!.checked"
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
                  v-else-if="subItems[idx]!.icon !== undefined"
                  class="w-radial-menu__sub-icon"
                  :style="
                    subItems[idx]!.iconColor ? { color: subItems[idx]!.iconColor } : undefined
                  "
                >
                  <span v-if="isStringIcon(subItems[idx]!.icon)">{{ subItems[idx]!.icon }}</span>
                  <component :is="subItems[idx]!.icon" v-else />
                </span>
                <span v-else-if="!subItems[idx]!.swatch" class="w-radial-menu__sub-label">
                  {{ subItems[idx]!.label }}
                </span>
                <span
                  v-if="hasChildren(subItems[idx]!)"
                  class="w-radial-menu__sub-more"
                  aria-hidden="true"
                />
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
