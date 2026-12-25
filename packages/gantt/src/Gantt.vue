<script setup lang="ts">
import { ContextMenu, type ContextMenuExpose } from '@wuhu-vue-ui/context-menu'
import { useControllableState, useRaf } from '@wuhu-vue-ui/core'
import { Empty } from '@wuhu-vue-ui/empty'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useId,
  useSlots,
  watch,
  type ComponentPublicInstance,
  type CSSProperties,
} from 'vue'
import GanttDependencies from './components/GanttDependencies.vue'
import GanttHeader from './components/GanttHeader.vue'
import GanttSidebarCell from './components/GanttSidebarCell.vue'
import GanttTaskBar from './components/GanttTaskBar.vue'
import GanttTaskPopover from './components/GanttTaskPopover.vue'
import { useGanttContextMenu } from './composables/useGanttContextMenu'
import { useGanttDrag } from './composables/useGanttDrag'
import { useGanttPopover } from './composables/useGanttPopover'
import { useGanttRows } from './composables/useGanttRows'
import { useGanttSidebarResize } from './composables/useGanttSidebarResize'
import { useGanttTimeline } from './composables/useGanttTimeline'
import { useGanttVirtual } from './composables/useGanttVirtual'
import type {
  GanttContextMenuSelectEvent,
  GanttContextMenuSlotProps,
  GanttDragEndEvent,
  GanttDragMode,
  GanttEmptySlotProps,
  GanttHeaderSegmentSlotProps,
  GanttLoadingSlotProps,
  GanttMilestoneSlotProps,
  GanttPopoverSlotProps,
  GanttProps,
  GanttRow,
  GanttScrollEvent,
  GanttSidebarSlotProps,
  GanttTask,
  GanttTaskDragEvent,
  GanttTaskId,
  GanttTaskSlotProps,
  GanttTaskUpdateEvent,
  GanttToolbarSlotProps,
  GanttTooltipSlotProps,
} from './types'
import { dayDiff, daySerial, isWeekend, parseDate, startOfDay, type DateLike } from './utils/date'
import {
  buildBarStyle,
  buildDependencyGraph,
  computeBarLayout,
  HEADER_HEIGHT,
  patchDependencyGraphForDrag,
  type RowView,
} from './utils/layout'
import { taskKey } from './utils/tasks'

const props = withDefaults(defineProps<GanttProps>(), {
  view: 'day',
  height: '600px',
  sidebarWidth: 280,
  sidebarResizable: true,
  minSidebarWidth: 140,
  maxSidebarWidth: 600,
  rowHeight: 44,
  taskHeight: 24,
  rangePadding: 3,
  maxRangeDays: 730,
  readonly: false,
  draggable: true,
  resizable: true,
  selectable: true,
  showProgress: true,
  showToday: true,
  showWeekends: true,
  showDependencies: true,
  defaultExpandAll: true,
  weekStartsOn: 1,
  locale: 'zh-CN',
  loading: false,
  scrollToToday: false,
  expandLabel: '展开',
  collapseLabel: '收起',
  taskHeaderText: '任务',
  todayText: '今天',
  emptyText: '暂无任务',
  progressText: '进度',
})

const emit = defineEmits<{
  'update:selected': [id: GanttTaskId | null]
  'update:sidebarWidth': [width: number]
  'task-click': [task: GanttTask, event: MouseEvent]
  'task-dblclick': [task: GanttTask, event: MouseEvent]
  'task-contextmenu': [task: GanttTask, event: MouseEvent]
  'context-menu-select': [event: GanttContextMenuSelectEvent]
  'task-update': [event: GanttTaskUpdateEvent]
  'task-drag-start': [task: GanttTask, mode: GanttDragMode]
  'task-drag': [event: GanttTaskDragEvent]
  'task-drag-end': [event: GanttDragEndEvent]
  expand: [task: GanttTask, expanded: boolean]
  scroll: [event: GanttScrollEvent]
}>()

defineSlots<{
  toolbar?: (props: GanttToolbarSlotProps) => unknown
  corner?: (props: { taskCount: number }) => unknown
  'header-primary'?: (props: GanttHeaderSegmentSlotProps) => unknown
  'header-secondary'?: (props: GanttHeaderSegmentSlotProps) => unknown
  sidebar?: (props: GanttSidebarSlotProps) => unknown
  task?: (props: GanttTaskSlotProps) => unknown
  milestone?: (props: GanttMilestoneSlotProps) => unknown
  popover?: (props: GanttPopoverSlotProps) => unknown
  tooltip?: (props: GanttTooltipSlotProps) => unknown
  'popover-footer'?: (props: GanttPopoverSlotProps) => unknown
  'context-menu'?: (props: GanttContextMenuSlotProps) => unknown
  empty?: (props: GanttEmptySlotProps) => unknown
  loading?: (props: GanttLoadingSlotProps) => unknown
}>()

const slots = useSlots()
const scrollRef = shallowRef<HTMLElement>()
const activeBarKey = ref<string | null>(null)
const today = ref(startOfDay(new Date()))
const markerId = `w-gantt-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

const { value: selected, setValue: setSelected } = useControllableState<GanttTaskId | null>({
  value: () => props.selected,
  defaultValue: null,
  onChange: (value) => emit('update:selected', value),
})

const selectedKey = computed(() => (selected.value === null ? null : taskKey(selected.value)))

const { resolution, byKey, rows, rowByKey, toggleTask, expandAncestors } = useGanttRows({
  tasks: () => props.tasks,
  today,
  defaultExpandAll: () => props.defaultExpandAll,
  onExpand: (task, expanded) => emit('expand', task, expanded),
})

const {
  weekStartsOn,
  dayWidth,
  range,
  rangeStartSerial,
  days,
  timelineWidth,
  todaySerial,
  todayVisible,
  todayX,
  formatters,
  primarySegments,
  secondarySegments,
} = useGanttTimeline({
  resolution,
  today,
  view: () => props.view,
  dayWidth: () => props.dayWidth,
  startDate: () => props.startDate,
  endDate: () => props.endDate,
  rangePadding: () => props.rangePadding,
  maxRangeDays: () => props.maxRangeDays,
  weekStartsOn: () => props.weekStartsOn,
  locale: () => props.locale,
  showToday: () => props.showToday,
})

const popover = useGanttPopover({ rows, rowByKey })

const popoverParentTask = computed<GanttTask | null>(() => {
  const parentKey = popover.activeRow.value?.parentKey
  if (!parentKey) return null
  return byKey.value.get(parentKey)?.task ?? null
})

const popoverDependencies = computed<{ id: GanttTaskId; name: string }[]>(() => {
  const deps = popover.activeRow.value?.task.dependencies
  if (!deps?.length) return []
  return deps.map((id) => ({
    id,
    name: byKey.value.get(taskKey(id))?.task.name ?? String(id),
  }))
})

function formatPopoverDate(date: Date): string {
  return formatters.value.fullDate.format(date)
}

function registerPopoverRef(el: Element | ComponentPublicInstance | null) {
  popover.popoverRef.value = el instanceof HTMLElement ? el : undefined
}

function selectRow(row: GanttRow) {
  if (!props.selectable) return
  setSelected(row.task.id)
}

function hidePopover() {
  popover.close()
}

const contextMenuRef = shallowRef<ContextMenuExpose>()

function setContextMenuRef(el: unknown) {
  contextMenuRef.value = (el as ContextMenuExpose | null) ?? undefined
}
const contextMenu = useGanttContextMenu({
  menuRef: contextMenuRef,
  items: () => props.contextMenuItems,
  hasCustomSlot: () => Boolean(slots['context-menu']),
  onContextMenu: (task, event) => emit('task-contextmenu', task, event),
  onSelect: (event) => emit('context-menu-select', event),
  onSelectRow: selectRow,
  onHideTooltip: hidePopover,
})

const sidebarResize = useGanttSidebarResize({
  scrollRef,
  sidebarWidth: () => props.sidebarWidth,
  minSidebarWidth: () => props.minSidebarWidth,
  maxSidebarWidth: () => props.maxSidebarWidth,
  resizable: () => props.sidebarResizable,
  onBeforeResize: () => {
    hidePopover()
    contextMenu.close()
  },
  onUpdateWidth: (width) => emit('update:sidebarWidth', width),
})

const currentSidebarWidth = sidebarResize.width

const drag = useGanttDrag({
  scrollRef,
  range,
  dayWidth,
  sidebarWidth: () => currentSidebarWidth.value,
  readonly: () => props.readonly,
  draggable: () => props.draggable,
  resizable: () => props.resizable,
  onSelectRow: selectRow,
  onHideTooltip: hidePopover,
  onTaskDragStart: (task, mode) => emit('task-drag-start', task, mode),
  onTaskDrag: (event) => emit('task-drag', event),
  onTaskDragEnd: (event) => emit('task-drag-end', event),
  onTaskUpdate: (event) => emit('task-update', event),
})

const bodyHeight = computed(() => rows.value.length * props.rowHeight)

function toUnit(value: string | number | undefined): string | undefined {
  return typeof value === 'number' ? `${value}px` : value
}

const rootStyle = computed(
  () =>
    ({
      height: toUnit(props.height),
      '--w-gantt-header-height': `${HEADER_HEIGHT}px`,
    }) as CSSProperties,
)

const canvasStyle = computed(() => ({
  width: `${currentSidebarWidth.value + timelineWidth.value}px`,
}))

const {
  rowVirtualizer,
  virtualRowViews,
  visibleDayCells,
  visiblePrimarySegments,
  visibleSecondarySegments,
} = useGanttVirtual({
  scrollRef,
  rows,
  range,
  rangeStartSerial,
  days,
  dayWidth,
  primarySegments,
  secondarySegments,
  rowHeight: () => props.rowHeight,
  taskHeight: () => props.taskHeight,
  sidebarWidth: () => currentSidebarWidth.value,
  height: () => props.height,
})

// Roving tabindex: exactly one rendered task bar is reachable via Tab.
const tabStopKey = computed(() => {
  const rendered = virtualRowViews.value
  const key = activeBarKey.value
  if (key && rendered.some((entry) => entry.view.row.key === key)) return key
  return rendered[0]?.view.row.key ?? rows.value[0]?.key ?? null
})

const dependencyGraph = computed(() => {
  if (!props.showDependencies) return null
  return buildDependencyGraph(
    rows.value,
    range.value.start,
    dayWidth.value,
    props.rowHeight,
    props.taskHeight,
  )
})

const dependencyLines = computed(() => {
  const graph = dependencyGraph.value
  if (!graph) return []
  const activeDrag = drag.dragState.value
  if (!activeDrag) return graph.lines
  return patchDependencyGraphForDrag(
    graph,
    activeDrag.row.key,
    activeDrag.previewStart,
    activeDrag.previewEnd,
    rangeStartSerial.value,
    dayWidth.value,
    props.rowHeight,
    props.taskHeight,
  )
})

const fullDateCache = computed(() => {
  const fmt = formatters.value.fullDate
  const cache = new Map<number, string>()
  return (date: Date): string => {
    const serial = daySerial(date)
    let formatted = cache.get(serial)
    if (formatted === undefined) {
      formatted = fmt.format(date)
      if (cache.size >= 1024) cache.clear()
      cache.set(serial, formatted)
    }
    return formatted
  }
})

function barStyle(view: RowView): CSSProperties {
  const activeDrag = drag.dragState.value
  if (!activeDrag || activeDrag.row.key !== view.row.key) return view.style

  const layout = computeBarLayout(
    view.row,
    activeDrag.previewStart,
    activeDrag.previewEnd,
    range.value.start,
    dayWidth.value,
    props.rowHeight,
    props.taskHeight,
    rangeStartSerial.value,
  )
  if (activeDrag.mode === 'move') {
    const dx = layout.left - view.layout.left
    return dx === 0 ? view.style : { ...view.style, transform: `translate3d(${dx}px, 0, 0)` }
  }
  return buildBarStyle(layout, view.row.color, {
    textColor: view.row.task.textColor,
    progressColor: view.row.task.progressColor,
  })
}

function barAriaLabel(view: RowView): string {
  const progressShown = props.showProgress && view.row.progress > 0 && view.layout.width > 110
  const format = fullDateCache.value
  const start = format(view.row.start)
  const end = format(view.row.end)
  const dates = start === end ? start : `${start} - ${end}`
  const progress = progressShown ? ` ${view.row.progress}%` : ''
  const name = view.row.task.name
  return `${name}${progress}, ${dates}`.trim()
}

function keyboardShortcuts(row: GanttRow): string {
  const navigation = 'ArrowUp ArrowDown Home End'
  if (drag.canResize(row)) {
    return `${navigation} ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight Alt+ArrowLeft Alt+ArrowRight`
  }
  if (drag.canMove(row)) return `${navigation} ArrowLeft ArrowRight`
  return navigation
}

function dayClasses(day: Date) {
  return {
    'is-weekend': props.showWeekends && isWeekend(day),
    'is-today': props.showToday && daySerial(day) === todaySerial.value,
    'is-boundary':
      props.view === 'day' ||
      (props.view === 'week' && day.getDay() === weekStartsOn.value) ||
      (props.view === 'month' && day.getDate() === 1),
  }
}

function onSidebarClick(row: GanttRow, event: MouseEvent) {
  hidePopover()
  selectRow(row)
  emit('task-click', row.task, event)
}

function onTaskClick(row: GanttRow, event: MouseEvent) {
  if (drag.isRecentDragEnd()) return
  selectRow(row)
  emit('task-click', row.task, event)
  const target = event.currentTarget
  if (target instanceof HTMLElement) {
    popover.toggle(row, target)
  }
}

function onTaskDblClick(row: GanttRow, event: MouseEvent) {
  emit('task-dblclick', row.task, event)
}

function setActiveBar(row: GanttRow) {
  activeBarKey.value = row.key
}

function findBar(key: string): HTMLElement | null {
  const bars = scrollRef.value?.querySelectorAll<HTMLElement>('.w-gantt__bar')
  if (!bars) return null
  for (const bar of bars) {
    if (bar.dataset.rowKey === key) return bar
  }
  return null
}

let focusBarToken = 0

function focusBar(row: GanttRow) {
  const token = ++focusBarToken
  activeBarKey.value = row.key
  if (!findBar(row.key)) {
    rowVirtualizer.value.scrollToIndex(row.index, { align: 'auto' })
  }

  void (async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await nextTick()
      if (token !== focusBarToken) return
      const bar = findBar(row.key)
      if (bar) {
        bar.focus()
        return
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      if (token !== focusBarToken) return
    }
  })()
}

function onBarKeydown(event: KeyboardEvent, row: GanttRow) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    selectRow(row)
    const target = event.currentTarget
    if (target instanceof HTMLElement) {
      popover.toggle(row, target)
    }
    return
  }

  if (
    (event.key === 'ArrowUp' ||
      event.key === 'ArrowDown' ||
      event.key === 'Home' ||
      event.key === 'End') &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  ) {
    const visible = rows.value
    const current = row.index
    if (current < 0 || visible[current]?.key !== row.key) return

    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? visible.length - 1
          : event.key === 'ArrowUp'
            ? current - 1
            : current + 1
    if (nextIndex === current || nextIndex < 0 || nextIndex >= visible.length) return

    event.preventDefault()
    const next = visible[nextIndex]
    if (next) focusBar(next)
    return
  }

  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (event.ctrlKey || event.metaKey) return

  const direction = event.key === 'ArrowRight' ? 1 : -1
  let mode: GanttDragMode = 'move'

  if (event.shiftKey || event.altKey) {
    if (!drag.canResize(row)) {
      event.preventDefault()
      return
    }
    mode = event.shiftKey ? 'resize-end' : 'resize-start'
  } else if (!drag.canMove(row)) {
    return
  }

  event.preventDefault()
  selectRow(row)
  drag.keyboardNudge(row, mode, direction)
}

let pendingScrollEvent: GanttScrollEvent | null = null
const scrollRaf = useRaf(() => {
  if (!pendingScrollEvent) return
  emit('scroll', pendingScrollEvent)
  pendingScrollEvent = null
})

function handleScroll() {
  const scroll = scrollRef.value
  if (!scroll) return

  hidePopover()
  if (contextMenu.activeRow.value) contextMenu.close()

  pendingScrollEvent = {
    scrollTop: scroll.scrollTop,
    scrollLeft: scroll.scrollLeft,
  }

  if (typeof requestAnimationFrame === 'undefined') {
    emit('scroll', pendingScrollEvent)
    pendingScrollEvent = null
    return
  }

  if (!scrollRaf.isPending()) scrollRaf.schedule()
}

function scrollToDate(
  value: DateLike,
  options: { align?: 'start' | 'center' | 'end'; behavior?: ScrollBehavior } = {},
) {
  const scroll = scrollRef.value
  const date = parseDate(value)
  if (!scroll || !date) return

  const x = dayDiff(date, range.value.start) * dayWidth.value + dayWidth.value / 2
  const available = Math.max(1, scroll.clientWidth - currentSidebarWidth.value)
  const align = options.align ?? 'center'

  let left = x - available / 2
  if (align === 'start') left = x - 24
  if (align === 'end') left = x - available + 24

  scroll.scrollTo({
    left: Math.max(0, left),
    behavior: options.behavior ?? 'smooth',
  })
}

function scrollToToday() {
  scrollToDate(today.value)
}

async function scrollToTask(id: GanttTaskId) {
  const scroll = scrollRef.value
  const key = taskKey(id)
  if (!scroll || !byKey.value.has(key)) return

  if (expandAncestors(key)) await nextTick()

  const row = rowByKey.value.get(key)
  if (!row) return

  const x = dayDiff(row.start, range.value.start) * dayWidth.value + dayWidth.value / 2
  const available = Math.max(1, scroll.clientWidth - currentSidebarWidth.value)
  const viewportHeight = Math.max(0, scroll.clientHeight - HEADER_HEIGHT)
  const top = Math.max(0, row.index * props.rowHeight + props.rowHeight / 2 - viewportHeight / 2)

  scroll.scrollTo({
    left: Math.max(0, x - available / 2),
    top,
    behavior: 'smooth',
  })
}

function getTaskById(id: GanttTaskId): GanttTask | undefined {
  return byKey.value.get(taskKey(id))?.task
}

watch(
  () => props.scrollToToday,
  (shouldScroll) => {
    if (shouldScroll) nextTick(scrollToToday)
  },
)

onMounted(() => {
  if (props.scrollToToday) nextTick(scrollToToday)
})

onBeforeUnmount(() => {
  focusBarToken += 1
  scrollRaf.cancel()
})

defineExpose({
  rows,
  scrollRef,
  scrollToDate,
  scrollToToday,
  scrollToTask,
  getTaskById,
})
</script>

<template>
  <div
    class="w-gantt"
    :class="{
      'is-loading': loading,
      'is-dragging': Boolean(drag.dragState.value),
      'is-resizing-sidebar': sidebarResize.resizing.value,
    }"
    :style="rootStyle"
    :aria-busy="loading"
  >
    <div v-if="$slots.toolbar" class="w-gantt__toolbar">
      <slot
        name="toolbar"
        :view="view"
        :start-date="range.start"
        :end-date="range.end"
        :scroll-to-today="scrollToToday"
        :scroll-to-task="scrollToTask"
      />
    </div>

    <div class="w-gantt__viewport">
      <div ref="scrollRef" class="w-gantt__scroll" @scroll.passive="handleScroll">
        <div
          class="w-gantt__canvas"
          :style="canvasStyle"
          role="treegrid"
          aria-label="甘特图"
          :aria-rowcount="rows.length + 1"
          :aria-colcount="2"
        >
          <GanttHeader
            :view="view"
            :sidebar-width="currentSidebarWidth"
            :timeline-width="timelineWidth"
            :day-width="dayWidth"
            :task-count="rows.length"
            :task-header-text="taskHeaderText"
            :show-weekends="showWeekends"
            :primary-segments="visiblePrimarySegments"
            :secondary-segments="visibleSecondarySegments"
          >
            <template v-if="$slots.corner" #corner="cornerProps">
              <slot name="corner" v-bind="cornerProps" />
            </template>
            <template v-if="$slots['header-primary']" #header-primary="segmentProps">
              <slot name="header-primary" v-bind="segmentProps" />
            </template>
            <template v-if="$slots['header-secondary']" #header-secondary="segmentProps">
              <slot name="header-secondary" v-bind="segmentProps" />
            </template>
          </GanttHeader>

          <div class="w-gantt__body" :style="{ height: `${bodyHeight}px` }" role="rowgroup">
            <div
              class="w-gantt__grid"
              :style="{ left: `${currentSidebarWidth}px`, width: `${timelineWidth}px` }"
              aria-hidden="true"
            >
              <div
                v-for="cell in visibleDayCells"
                :key="cell.index"
                class="w-gantt__grid-day"
                :class="dayClasses(cell.day)"
                :style="{
                  width: `${dayWidth}px`,
                  left: `${cell.index * dayWidth}px`,
                }"
              />
            </div>

            <div class="w-gantt__rows">
              <div
                v-for="{ item, view } in virtualRowViews"
                :key="view.row.key"
                class="w-gantt__row"
                :class="{
                  'is-selected': selectedKey === view.row.key,
                  'is-group': view.row.hasChildren,
                }"
                :style="{
                  height: `${rowHeight}px`,
                  transform: `translate3d(0, ${item.start - HEADER_HEIGHT}px, 0)`,
                }"
                role="row"
                :aria-rowindex="view.row.index + 2"
                :aria-level="view.row.depth + 1"
                :aria-expanded="view.row.hasChildren ? view.row.expanded : undefined"
                :aria-selected="selectedKey === view.row.key"
              >
                <GanttSidebarCell
                  :row="view.row"
                  :sidebar-width="currentSidebarWidth"
                  :expand-label="expandLabel"
                  :collapse-label="collapseLabel"
                  @click="onSidebarClick"
                  @contextmenu="contextMenu.open"
                  @toggle="toggleTask"
                >
                  <template v-if="$slots.sidebar" #sidebar="sidebarProps">
                    <slot name="sidebar" v-bind="sidebarProps" />
                  </template>
                </GanttSidebarCell>

                <div class="w-gantt__timeline" :style="{ width: `${timelineWidth}px` }">
                  <GanttTaskBar
                    :view="view"
                    :bar-style="barStyle(view)"
                    :start="drag.effectiveDates(view.row).start"
                    :end="drag.effectiveDates(view.row).end"
                    :selected="selectedKey === view.row.key"
                    :dragging="drag.dragState.value?.row.key === view.row.key"
                    :can-move="drag.canMove(view.row)"
                    :can-resize="drag.canResize(view.row)"
                    :show-progress="showProgress"
                    :is-tab-stop="tabStopKey === view.row.key"
                    :bar-label="barAriaLabel(view)"
                    :key-shortcuts="keyboardShortcuts(view.row)"
                    @focus="setActiveBar"
                    @pointerdown="drag.beginTaskDrag"
                    @click="onTaskClick"
                    @dblclick="onTaskDblClick"
                    @contextmenu="contextMenu.open"
                    @keydown="onBarKeydown"
                  >
                    <template v-if="$slots.task" #task="taskProps">
                      <slot name="task" v-bind="taskProps" />
                    </template>
                    <template v-if="$slots.milestone" #milestone="milestoneProps">
                      <slot name="milestone" v-bind="milestoneProps" />
                    </template>
                  </GanttTaskBar>
                </div>
              </div>
            </div>

            <GanttDependencies
              v-if="showDependencies && dependencyLines.length > 0"
              :lines="dependencyLines"
              :marker-id="markerId"
              :width="timelineWidth"
              :height="bodyHeight"
              :left="currentSidebarWidth"
            />

            <div
              v-if="todayVisible"
              class="w-gantt__today-line"
              :style="{
                left: `${currentSidebarWidth + todayX}px`,
                height: `${bodyHeight}px`,
              }"
              :title="todayText"
              aria-hidden="true"
            >
              <span class="w-gantt__today-dot" />
            </div>

            <div v-if="rows.length > 0" class="w-gantt__sidebar-backdrop" aria-hidden="true">
              <div
                class="w-gantt__sidebar-backdrop-pane"
                :style="{ width: `${currentSidebarWidth}px` }"
              />
            </div>

            <GanttTaskPopover
              :state="popover.state.value"
              :row="popover.activeRow.value"
              :parent-task="popoverParentTask"
              :dependency-tasks="popoverDependencies"
              :format-date="formatPopoverDate"
              :show-progress="showProgress"
              :progress-text="progressText"
              :register-popover-ref="registerPopoverRef"
              @close="popover.close()"
            >
              <template v-if="$slots.popover" #popover="popoverProps">
                <slot name="popover" v-bind="popoverProps" />
              </template>
              <template v-if="$slots.tooltip" #tooltip="tooltipProps">
                <slot name="tooltip" v-bind="tooltipProps" />
              </template>
              <template v-if="$slots['popover-footer']" #popover-footer="footerProps">
                <slot name="popover-footer" v-bind="footerProps" />
              </template>
            </GanttTaskPopover>

            <div v-if="rows.length === 0 && !loading" class="w-gantt__empty">
              <slot name="empty" :view="view" :start-date="range.start" :end-date="range.end">
                <Empty size="sm" :title="emptyText" />
              </slot>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="sidebarResizable && rows.length > 0"
        class="w-gantt__resizer"
        :class="{ 'is-resizing': sidebarResize.resizing.value }"
        :style="{
          left: `${currentSidebarWidth}px`,
          bottom: `${sidebarResize.scrollbarHeight.value}px`,
        }"
        role="separator"
        tabindex="0"
        aria-orientation="vertical"
        aria-label="调整任务列宽度"
        :aria-valuenow="currentSidebarWidth"
        :aria-valuemin="sidebarResize.minWidth.value"
        :aria-valuemax="sidebarResize.effectiveMaxWidth.value"
        @pointerdown="sidebarResize.beginResize"
        @dblclick="sidebarResize.resetWidth"
        @keydown="sidebarResize.handleKeydown"
      />
    </div>

    <ContextMenu
      :ref="setContextMenuRef"
      :items="contextMenu.resolveContextMenuItems"
      :classes="contextMenu.menuClasses"
      :aria-label="contextMenu.activeRow.value?.task.name ?? '上下文菜单'"
      @select="contextMenu.handleMenuSelect"
      @close="contextMenu.handleMenuClose"
    >
      <template v-if="$slots['context-menu']" #default>
        <slot
          v-if="contextMenu.activeRow.value"
          name="context-menu"
          :task="contextMenu.activeRow.value.task"
          :row="contextMenu.activeRow.value"
          :close="contextMenu.close"
          :select="contextMenu.select"
        />
      </template>
    </ContextMenu>

    <div v-if="loading" class="w-gantt__loading" aria-live="polite">
      <slot name="loading" :loading="loading">
        <span class="w-gantt__spinner" aria-hidden="true" />
      </slot>
    </div>
  </div>
</template>
