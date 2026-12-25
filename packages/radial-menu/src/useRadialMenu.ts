import { clamp, useControllableState, useDismissable } from '@wuhu-vue-ui/core'
import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import {
  buildArcIndicatorPath,
  buildPrimaryRingLayout,
  buildSubRingLayout,
  hitTestRadialPoint,
  type SectorGeometry,
  type SubRingLayout,
} from './geometry'
import type {
  RadialMenuActiveDetails,
  RadialMenuItem,
  RadialMenuOpenDetails,
  RadialMenuProps,
  RadialMenuSelectDetails,
  RadialMenuSize,
} from './types'

export interface RadialMenuSizeMetrics {
  diameter: number
  hubSize: number
  subRingWidth: number
}

export const RADIAL_MENU_SIZE_MAP: Record<RadialMenuSize, RadialMenuSizeMetrics> = {
  small: { diameter: 232, hubSize: 84, subRingWidth: 44 },
  medium: { diameter: 284, hubSize: 104, subRingWidth: 54 },
  large: { diameter: 344, hubSize: 124, subRingWidth: 64 },
}

export interface UseRadialMenuEmit {
  (event: 'update:open', value: boolean): void
  (event: 'open', details: RadialMenuOpenDetails): void
  (event: 'close'): void
  (event: 'select', details: RadialMenuSelectDetails): void
  (event: 'active-change', details: RadialMenuActiveDetails): void
}

interface DrillFrame {
  item: RadialMenuItem
  ancestors: RadialMenuItem[]
  returnPrimaryIndex: number
}

const VIEWPORT_PADDING = 14

function findNextEnabledIndex(items: RadialMenuItem[], current: number, delta: number): number {
  const total = items.length
  if (total === 0) return -1
  const start = current < 0 ? (delta > 0 ? -1 : 0) : current
  for (let step = 1; step <= total; step += 1) {
    const idx = (start + delta * step + total * 2) % total
    if (!items[idx]?.disabled) return idx
  }
  return -1
}

function hasNestedChildren(items: RadialMenuItem[]): boolean {
  for (const item of items) {
    if (Array.isArray(item.children) && item.children.length > 0) return true
  }
  return false
}

function reconcileDrillStack(rootItems: RadialMenuItem[], stack: DrillFrame[]): DrillFrame[] {
  if (stack.length === 0) return stack
  const nextStack: DrillFrame[] = []
  let pool = rootItems

  for (const frame of stack) {
    const resolvedAncestors: RadialMenuItem[] = []
    let cursor = rootItems
    let valid = true
    for (const anc of frame.ancestors) {
      const found = cursor.find((candidate) => candidate.key === anc.key)
      if (!found) {
        valid = false
        break
      }
      resolvedAncestors.push(found)
      cursor = found.children ?? []
    }
    if (!valid || resolvedAncestors.length === 0) break

    const resolvedTarget = resolvedAncestors[resolvedAncestors.length - 1]!
    if (!resolvedTarget.children || resolvedTarget.children.length === 0) break
    const returnIdx = Math.min(frame.returnPrimaryIndex, pool.length - 1)
    nextStack.push({
      item: resolvedTarget,
      ancestors: resolvedAncestors,
      returnPrimaryIndex: returnIdx,
    })
    pool = resolvedTarget.children
  }

  return nextStack
}

export function useRadialMenu(
  props: Required<
    Pick<
      RadialMenuProps,
      | 'items'
      | 'trigger'
      | 'inline'
      | 'size'
      | 'gap'
      | 'cornerRadius'
      | 'startAngle'
      | 'closeOnSelect'
      | 'defaultTitle'
      | 'defaultDescription'
      | 'theme'
      | 'teleportTo'
    >
  > &
    Pick<RadialMenuProps, 'open' | 'x' | 'y' | 'hubSize' | 'subRingWidth' | 'defaultActiveKey'>,
  emit: UseRadialMenuEmit,
  wheelRef: Ref<HTMLElement | null>,
) {
  const { value: openState, setValue: setOpenState } = useControllableState<boolean>({
    value: () => props.open,
    defaultValue: false,
    onChange: (next) => {
      emit('update:open', next)
    },
  })

  const isVisible = computed(() => (props.inline ? props.open !== false : openState.value))

  const hasAnySubRing = computed(() => hasNestedChildren(props.items))

  const sizeMetrics = computed(
    () => RADIAL_MENU_SIZE_MAP[props.size] ?? RADIAL_MENU_SIZE_MAP.medium,
  )
  const resolvedHubSize = computed(() => props.hubSize ?? sizeMetrics.value.hubSize)
  const resolvedSubRingWidth = computed(() => props.subRingWidth ?? sizeMetrics.value.subRingWidth)

  const hubRadius = computed(() => Math.max(24, resolvedHubSize.value / 2))
  const primaryInnerRadius = computed(() => hubRadius.value + props.gap + 6)
  const primaryOuterRadius = computed(() =>
    Math.max(primaryInnerRadius.value + 36, sizeMetrics.value.diameter / 2),
  )
  const subInnerRadius = computed(() => primaryOuterRadius.value + props.gap + 4)
  const subOuterRadius = computed(
    () => subInnerRadius.value + Math.max(28, resolvedSubRingWidth.value),
  )

  const maxRadius = computed(() =>
    hasAnySubRing.value ? subOuterRadius.value : primaryOuterRadius.value,
  )
  const canvasPadding = 16
  const canvasSize = computed(() => Math.ceil((maxRadius.value + canvasPadding) * 2))
  const center = computed(() => canvasSize.value / 2)

  const position = ref<{ x: number; y: number }>({
    x: props.x ?? 0,
    y: props.y ?? 0,
  })
  let hasExplicitPosition = props.x !== undefined || props.y !== undefined

  const drillStack = shallowRef<DrillFrame[]>([])
  const drillDirection = ref<'forward' | 'back' | null>(null)
  const activeIndex = ref<number>(-1)
  const activeSubIndex = ref<number>(-1)

  const currentFrame = computed<DrillFrame | null>(() =>
    drillStack.value.length > 0 ? (drillStack.value[drillStack.value.length - 1] ?? null) : null,
  )

  const currentItems = computed<RadialMenuItem[]>(() =>
    currentFrame.value ? (currentFrame.value.item.children ?? []) : props.items,
  )

  const canGoBack = computed<boolean>(() => drillStack.value.length > 0)
  const depth = computed<number>(() => drillStack.value.length)
  const breadcrumb = computed<RadialMenuItem[]>(() => currentFrame.value?.ancestors ?? [])

  const levelKey = computed<string>(() => {
    if (breadcrumb.value.length === 0) return 'root'
    return breadcrumb.value.map((item) => String(item.key)).join('/')
  })

  function syncDefaultActive() {
    if (props.defaultActiveKey === undefined || drillStack.value.length > 0) return
    const found = props.items.findIndex(
      (item) => item.key === props.defaultActiveKey && !item.disabled,
    )
    activeIndex.value = found
    activeSubIndex.value = -1
  }

  if (props.inline || props.open === true) {
    syncDefaultActive()
  }

  const primarySectors = computed<SectorGeometry[]>(() =>
    buildPrimaryRingLayout(
      currentItems.value.length,
      center.value,
      center.value,
      primaryInnerRadius.value,
      primaryOuterRadius.value,
      props.startAngle,
      props.gap,
      props.cornerRadius,
    ),
  )

  const activeItem = computed<RadialMenuItem | null>(() => {
    const idx = activeIndex.value
    return idx >= 0 && idx < currentItems.value.length ? (currentItems.value[idx] ?? null) : null
  })

  const activeSector = computed<SectorGeometry | null>(() => {
    const idx = activeIndex.value
    return idx >= 0 && idx < primarySectors.value.length
      ? (primarySectors.value[idx] ?? null)
      : null
  })

  const subItems = computed<RadialMenuItem[]>(() => activeItem.value?.children ?? [])

  const subRing = computed<SubRingLayout | null>(() => {
    if (!activeSector.value || subItems.value.length === 0) return null
    return buildSubRingLayout(
      subItems.value.length,
      activeSector.value.midAngle,
      center.value,
      center.value,
      subInnerRadius.value,
      subOuterRadius.value,
      props.gap,
      props.cornerRadius,
    )
  })

  const activeSubItem = computed<RadialMenuItem | null>(() => {
    const idx = activeSubIndex.value
    return idx >= 0 && idx < subItems.value.length ? (subItems.value[idx] ?? null) : null
  })

  const indicatorPath = computed<string>(() => {
    if (!activeSector.value) return ''
    return buildArcIndicatorPath(
      center.value,
      center.value,
      hubRadius.value + 5,
      activeSector.value.startAngle,
      activeSector.value.endAngle,
    )
  })

  const hubTitle = computed<string>(() => {
    if (activeSubItem.value) return activeSubItem.value.label
    if (activeItem.value) return activeItem.value.label
    if (currentFrame.value) return currentFrame.value.item.label
    return props.defaultTitle
  })

  const hubDescription = computed<string>(() => {
    if (activeSubItem.value) {
      if (activeSubItem.value.description) return activeSubItem.value.description
      if (activeSubItem.value.children && activeSubItem.value.children.length > 0) {
        return '点击进入下级'
      }
      if (activeItem.value) return activeItem.value.label
    }
    if (activeItem.value?.description) return activeItem.value.description
    if (currentFrame.value) return '点击返回上级'
    return props.defaultDescription
  })

  function clampPosition(rawX: number, rawY: number): { x: number; y: number } {
    if (typeof window === 'undefined') return { x: rawX, y: rawY }
    const extent = maxRadius.value + VIEWPORT_PADDING
    const maxX = window.innerWidth - extent
    const maxY = window.innerHeight - extent
    const x = extent > maxX ? window.innerWidth / 2 : clamp(rawX, extent, maxX)
    const y = extent > maxY ? window.innerHeight / 2 : clamp(rawY, extent, maxY)
    return { x: Math.round(x), y: Math.round(y) }
  }

  function setActive(nextPrimary: number, nextSub: number) {
    if (activeIndex.value === nextPrimary && activeSubIndex.value === nextSub) return
    activeIndex.value = nextPrimary
    activeSubIndex.value = nextSub
    emit('active-change', {
      item: activeItem.value,
      subItem: activeSubItem.value,
    })
  }

  function resetLevel() {
    if (drillStack.value.length === 0) return
    drillDirection.value = 'back'
    drillStack.value = []
    setActive(-1, -1)
  }

  function drillInto(target: RadialMenuItem, extraParents: RadialMenuItem[], returnIndex: number) {
    const baseAncestors = currentFrame.value?.ancestors ?? []
    drillDirection.value = 'forward'
    drillStack.value = [
      ...drillStack.value,
      {
        item: target,
        ancestors: [...baseAncestors, ...extraParents, target],
        returnPrimaryIndex: returnIndex,
      },
    ]
    setActive(-1, -1)
  }

  function goBack(): boolean {
    if (drillStack.value.length === 0) return false
    const popped = drillStack.value[drillStack.value.length - 1]!
    drillDirection.value = 'back'
    drillStack.value = drillStack.value.slice(0, -1)
    const candidate = currentItems.value[popped.returnPrimaryIndex]
    const restoredIndex =
      popped.returnPrimaryIndex >= 0 && candidate && !candidate.disabled
        ? popped.returnPrimaryIndex
        : -1
    setActive(restoredIndex, -1)
    return true
  }

  function open(pos?: { x: number; y: number }) {
    if (props.inline) return
    const rawX = pos?.x ?? props.x ?? (typeof window !== 'undefined' ? window.innerWidth / 2 : 0)
    const rawY = pos?.y ?? props.y ?? (typeof window !== 'undefined' ? window.innerHeight / 2 : 0)
    const nextPos = clampPosition(rawX, rawY)
    position.value = nextPos
    hasExplicitPosition =
      pos?.x !== undefined || pos?.y !== undefined || props.x !== undefined || props.y !== undefined
    drillDirection.value = null
    drillStack.value = []
    if (props.defaultActiveKey !== undefined) {
      syncDefaultActive()
    } else {
      activeIndex.value = -1
      activeSubIndex.value = -1
    }
    setOpenState(true)
    if (props.open === undefined) emit('open', nextPos)
  }

  function openAtEvent(event: MouseEvent) {
    if (event.type === 'contextmenu') {
      event.preventDefault()
    }
    let x = event.clientX
    let y = event.clientY
    if (x === 0 && y === 0 && event.currentTarget instanceof HTMLElement) {
      const rect = event.currentTarget.getBoundingClientRect()
      if (rect.width > 0 || rect.height > 0) {
        x = rect.left + rect.width / 2
        y = rect.top + rect.height / 2
      }
    }
    open({ x, y })
  }

  if (props.x !== undefined || props.y !== undefined) {
    position.value = clampPosition(props.x ?? 0, props.y ?? 0)
  } else if (!props.inline && props.open === true && typeof window !== 'undefined') {
    position.value = clampPosition(window.innerWidth / 2, window.innerHeight / 2)
  }

  function resetOpenState() {
    invalidateWheelCenter()
    syncRectInvalidation(false)
    hasExplicitPosition = props.x !== undefined || props.y !== undefined
    drillDirection.value = null
    drillStack.value = []
    activeIndex.value = -1
    activeSubIndex.value = -1
  }

  function close() {
    if (props.inline) {
      drillDirection.value = null
      drillStack.value = []
      setActive(-1, -1)
      return
    }
    if (!openState.value) return
    setOpenState(false)
    if (props.open === undefined) {
      resetOpenState()
      emit('close')
    }
  }

  function handleHubClick() {
    if (canGoBack.value) {
      goBack()
      return
    }
    close()
  }

  function selectPrimary(index: number) {
    const item = currentItems.value[index]
    if (!item || item.disabled) return

    if (item.children && item.children.length > 0) {
      setActive(index, -1)
      return
    }

    const baseAncestors = currentFrame.value?.ancestors ?? []
    const parent = currentFrame.value?.item
    setActive(index, -1)
    emit('select', {
      item,
      ...(parent ? { parent } : {}),
      path: [...baseAncestors, item],
    })
    if (props.closeOnSelect && !props.inline) {
      close()
    }
  }

  function selectSub(index: number) {
    const parent = activeItem.value
    const item = subItems.value[index]
    if (!parent || !item || item.disabled) return

    // Hybrid mode: level 2 items with deeper children drill down into a new wheel level.
    if (item.children && item.children.length > 0) {
      drillInto(item, [parent], activeIndex.value)
      return
    }

    const baseAncestors = currentFrame.value?.ancestors ?? []
    setActive(activeIndex.value, index)
    emit('select', {
      item,
      parent,
      path: [...baseAncestors, parent, item],
    })
    if (props.closeOnSelect && !props.inline) {
      close()
    }
  }

  let cachedWheelCenter: { cx: number; cy: number } | null = null
  let listeningRectInvalidation = false

  function invalidateWheelCenter() {
    cachedWheelCenter = null
  }

  function syncRectInvalidation(active: boolean) {
    if (typeof window === 'undefined') return
    if (active && !listeningRectInvalidation) {
      listeningRectInvalidation = true
      window.addEventListener('scroll', invalidateWheelCenter, { capture: true, passive: true })
      window.addEventListener('resize', invalidateWheelCenter, { passive: true })
    } else if (!active && listeningRectInvalidation) {
      listeningRectInvalidation = false
      window.removeEventListener('scroll', invalidateWheelCenter, true)
      window.removeEventListener('resize', invalidateWheelCenter)
    }
  }

  function readWheelCenter(force = false): { cx: number; cy: number } | null {
    if (!force && cachedWheelCenter) return cachedWheelCenter
    const el = wheelRef.value
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    cachedWheelCenter = { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 }
    return cachedWheelCenter
  }

  function handleWheelPointerEnter() {
    syncRectInvalidation(true)
    readWheelCenter(true)
  }

  function handleWheelPointerMove(event: PointerEvent) {
    const centerPt = readWheelCenter(false)
    if (!centerPt) return

    const dx = event.clientX - centerPt.cx
    const dy = event.clientY - centerPt.cy
    const hit = hitTestRadialPoint(dx, dy, hubRadius.value, primarySectors.value, subRing.value)

    if (hit.zone === 'hub') {
      setActive(-1, -1)
      return
    }

    if (hit.zone === 'sub') {
      const subItem = subItems.value[hit.index]
      if (subItem && !subItem.disabled) {
        setActive(activeIndex.value, hit.index)
      }
      return
    }

    if (hit.zone === 'primary') {
      const primaryItem = currentItems.value[hit.index]
      if (primaryItem && !primaryItem.disabled) {
        setActive(hit.index, -1)
      }
    }
  }

  function handleSectorEnter(index: number) {
    const item = currentItems.value[index]
    if (!item || item.disabled) return
    setActive(index, -1)
  }

  function handleSubSectorEnter(index: number) {
    const item = subItems.value[index]
    if (!item || item.disabled) return
    setActive(activeIndex.value, index)
  }

  function handleHubEnter() {
    setActive(-1, -1)
  }

  function handleWheelPointerLeave() {
    invalidateWheelCenter()
    syncRectInvalidation(false)
    if (activeSubIndex.value !== -1) {
      setActive(activeIndex.value, -1)
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!isVisible.value) return
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return
    if (event.metaKey || event.ctrlKey || event.altKey) return

    if (!props.inline && event.target instanceof HTMLElement) {
      const isInsideWheel = Boolean(wheelRef.value?.contains(event.target))
      if (
        !isInsideWheel &&
        event.target.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
        )
      ) {
        return
      }
    }

    const key = event.key

    if (key === 'ArrowRight' || key === 'ArrowDown') {
      event.preventDefault()
      if (activeSubIndex.value >= 0 && subItems.value.length > 0) {
        const nextSub = findNextEnabledIndex(subItems.value, activeSubIndex.value, 1)
        if (nextSub >= 0) setActive(activeIndex.value, nextSub)
      } else {
        const nextPrimary = findNextEnabledIndex(currentItems.value, activeIndex.value, 1)
        if (nextPrimary >= 0) setActive(nextPrimary, -1)
      }
      return
    }

    if (key === 'ArrowLeft' || key === 'ArrowUp') {
      event.preventDefault()
      if (activeSubIndex.value >= 0 && subItems.value.length > 0) {
        const prevSub = findNextEnabledIndex(subItems.value, activeSubIndex.value, -1)
        if (prevSub >= 0) setActive(activeIndex.value, prevSub)
      } else {
        const prevPrimary = findNextEnabledIndex(currentItems.value, activeIndex.value, -1)
        if (prevPrimary >= 0) setActive(prevPrimary, -1)
      }
      return
    }

    if (key === 'Backspace') {
      if (activeSubIndex.value >= 0) {
        event.preventDefault()
        setActive(activeIndex.value, -1)
        return
      }
      if (canGoBack.value) {
        event.preventDefault()
        goBack()
        return
      }
    }

    if (key === 'Escape' && props.inline) {
      if (canGoBack.value) {
        event.preventDefault()
        goBack()
      } else {
        setActive(-1, -1)
      }
      return
    }

    if (key === 'Enter' || key === ' ') {
      if (
        activeIndex.value < 0 &&
        event.target instanceof HTMLElement &&
        event.target.closest('.w-radial-menu__hub')
      ) {
        return
      }
      if (activeSubIndex.value >= 0) {
        event.preventDefault()
        selectSub(activeSubIndex.value)
        return
      }
      if (activeIndex.value >= 0) {
        event.preventDefault()
        const item = currentItems.value[activeIndex.value]
        if (item?.children && item.children.length > 0) {
          const firstChild = findNextEnabledIndex(item.children, -1, 1)
          setActive(activeIndex.value, firstChild)
        } else {
          selectPrimary(activeIndex.value)
        }
      }
    }
  }

  let listeningKeys = false

  function startKeyListener() {
    if (listeningKeys || typeof window === 'undefined') return
    listeningKeys = true
    window.addEventListener('keydown', handleKeydown)
  }

  function stopKeyListener() {
    if (!listeningKeys || typeof window === 'undefined') return
    listeningKeys = false
    window.removeEventListener('keydown', handleKeydown)
  }

  useDismissable({
    enabled: () => !props.inline && openState.value,
    ignore: () => wheelRef.value,
    pointer: true,
    escape: true,
    resize: true,
    scroll: true,
    onDismiss: (reason, event) => {
      if (reason === 'escape' && goBack()) {
        event?.preventDefault()
        return
      }
      close()
    },
  })

  watch(
    () => !props.inline && openState.value,
    (active) => {
      if (active) startKeyListener()
      else stopKeyListener()
    },
    { immediate: true },
  )

  watch(
    () => [props.x, props.y] as const,
    ([nextX, nextY]) => {
      if (nextX === undefined && nextY === undefined) {
        hasExplicitPosition = false
        return
      }
      hasExplicitPosition = true
      position.value = clampPosition(nextX ?? position.value.x, nextY ?? position.value.y)
    },
  )

  watch([position, canvasSize], invalidateWheelCenter)

  watch(maxRadius, () => {
    if (!props.inline && openState.value) {
      position.value = clampPosition(position.value.x, position.value.y)
    }
  })

  watch(
    () => props.open,
    (next, prev) => {
      if (props.inline) return
      if (next && !prev) {
        const defaultX = typeof window !== 'undefined' ? window.innerWidth / 2 : 0
        const defaultY = typeof window !== 'undefined' ? window.innerHeight / 2 : 0
        const rawX = props.x ?? (hasExplicitPosition ? position.value.x : defaultX)
        const rawY = props.y ?? (hasExplicitPosition ? position.value.y : defaultY)
        position.value = clampPosition(rawX, rawY)
        if (props.x !== undefined || props.y !== undefined) hasExplicitPosition = true
        if (props.defaultActiveKey !== undefined) {
          syncDefaultActive()
        }
      } else if (next === false && prev === true) {
        invalidateWheelCenter()
        syncRectInvalidation(false)
        resetOpenState()
        emit('close')
      }
    },
  )

  watch(
    () => props.defaultActiveKey,
    () => {
      if (props.inline) syncDefaultActive()
    },
  )

  watch(
    () => props.items,
    (nextItems) => {
      if (drillStack.value.length > 0) {
        const reconciled = reconcileDrillStack(nextItems, drillStack.value)
        if (reconciled.length !== drillStack.value.length) {
          drillDirection.value = null
          activeIndex.value = -1
          activeSubIndex.value = -1
        }
        drillStack.value = reconciled
      }

      const itemsNow = currentItems.value
      if (
        activeIndex.value >= itemsNow.length ||
        (activeIndex.value >= 0 && itemsNow[activeIndex.value]?.disabled)
      ) {
        activeIndex.value = -1
        activeSubIndex.value = -1
        return
      }

      const subsNow = subItems.value
      if (
        activeSubIndex.value >= subsNow.length ||
        (activeSubIndex.value >= 0 && subsNow[activeSubIndex.value]?.disabled)
      ) {
        activeSubIndex.value = -1
      }
    },
  )

  onScopeDispose(() => {
    stopKeyListener()
    syncRectInvalidation(false)
    invalidateWheelCenter()
  })

  return {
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
  }
}
