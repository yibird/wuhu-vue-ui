import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import { computePopoverPosition } from '../composables/useGanttPopover'
import Gantt from '../Gantt.vue'
import type { GanttContextMenuSelectEvent, GanttTask } from '../types'
import { pickContrastText } from '../utils/color'
import { DEFAULT_DAY_WIDTH } from '../utils/layout'
import { DEFAULT_GROUP_COLOR, DEFAULT_TASK_COLOR } from '../utils/tasks'

const tasks: GanttTask[] = [
  {
    id: 'group',
    name: 'Group',
    children: [
      {
        id: 'a',
        name: 'Task A',
        start: '2026-10-01',
        end: '2026-10-04',
        progress: 40,
        color: '#4f46e5',
      },
      {
        id: 'b',
        name: 'Task B',
        start: '2026-10-05',
        end: '2026-10-08',
        progress: 80,
        dependencies: ['a'],
      },
    ],
  },
]

function mountGantt(extraProps: Record<string, unknown> = {}) {
  return mount(Gantt, {
    props: {
      tasks,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
      view: 'day',
      ...extraProps,
    },
    attachTo: document.body,
  })
}

function firePointer(target: EventTarget, type: string, init: Record<string, unknown>) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(event, {
    button: 0,
    pointerId: 1,
    clientX: 0,
    clientY: 0,
    ...init,
  })
  target.dispatchEvent(event)
}

async function openContextMenu(wrapper: ReturnType<typeof mountGantt>, index = 1) {
  const rows = wrapper.findAll('.w-gantt__sidebar')
  await rows[index]!.trigger('contextmenu', { clientX: 120, clientY: 90 })
  await nextTick()
}

const popover = () => document.body.querySelector<HTMLElement>('.w-gantt__popover')
const contextMenu = () => document.body.querySelector<HTMLElement>('.w-gantt__context-menu')
const menuItemElements = () =>
  Array.from(document.body.querySelectorAll<HTMLElement>('.w-gantt__context-menu-item'))

describe('Gantt', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders a row per visible task', () => {
    const wrapper = mountGantt()
    expect(wrapper.findAll('.w-gantt__row')).toHaveLength(3)
    expect(wrapper.findAll('.w-gantt__bar')).toHaveLength(3)
    expect(wrapper.text()).toContain('Group')
    expect(wrapper.text()).toContain('Task A')
    wrapper.unmount()
  })

  it('opens a comprehensive detail popover on task click instead of hover', async () => {
    const richTasks: GanttTask[] = [
      {
        id: 'group',
        name: '产品研发',
        children: [
          {
            id: 'a',
            name: '需求设计',
            start: '2026-10-01',
            end: '2026-10-04',
            progress: 100,
            assignee: 'Lin',
          },
          {
            id: 'b',
            name: '功能开发',
            start: '2026-10-05',
            end: '2026-10-08',
            progress: 45,
            assignee: 'Chen',
            dependencies: ['a'],
          },
        ],
      },
    ]

    const wrapper = mountGantt({ tasks: richTasks })
    const bar = wrapper.findAll('.w-gantt__bar')[2]!

    // Hovering should not open the popover.
    await bar.trigger('mouseenter')
    await nextTick()
    expect(popover()).toBeNull()

    // Clicking opens the detail popover with comprehensive task information.
    await bar.trigger('click')
    await nextTick()

    const panel = popover()
    expect(panel).not.toBeNull()
    expect(panel?.dataset.placement).toBe('bottom')
    expect(panel?.textContent).toContain('功能开发')
    expect(panel?.textContent).toContain('进行中')
    expect(panel?.textContent).toContain('45%')
    expect(panel?.textContent).toContain('4 天')
    expect(panel?.textContent).toContain('Chen')
    expect(panel?.textContent).toContain('产品研发')
    expect(panel?.textContent).toContain('需求设计')

    // Clicking the same task bar toggles it closed.
    await bar.trigger('click')
    await nextTick()
    await vi.waitFor(() => expect(popover()).toBeNull())

    // Re-open and verify Escape & outside click dismissal.
    await bar.trigger('click')
    await nextTick()
    expect(popover()).not.toBeNull()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await vi.waitFor(() => expect(popover()).toBeNull())

    await bar.trigger('click')
    await nextTick()
    expect(popover()).not.toBeNull()

    window.dispatchEvent(new Event('pointerdown'))
    await vi.waitFor(() => expect(popover()).toBeNull())

    wrapper.unmount()
  })

  it('positions the task popover below by default and respects viewport boundaries', () => {
    const viewport = { width: 1000, height: 600 }
    const size = { width: 288, height: 220 }

    // Plenty of room below -> bottom placement, centered on anchor.
    const bottom = computePopoverPosition(
      { left: 400, right: 560, top: 120, bottom: 144, width: 160, height: 24 },
      size,
      { viewport },
    )
    expect(bottom.placement).toBe('bottom')
    expect(bottom.y).toBe(152)
    expect(bottom.x).toBe(336)

    // Near bottom edge -> flips above the anchor.
    const flipped = computePopoverPosition(
      { left: 400, right: 560, top: 480, bottom: 504, width: 160, height: 24 },
      size,
      { viewport },
    )
    expect(flipped.placement).toBe('top')
    expect(flipped.y).toBe(252)

    // Near right edge -> clamped inside right viewport margin.
    const rightClamped = computePopoverPosition(
      { left: 920, right: 990, top: 120, bottom: 144, width: 70, height: 24 },
      size,
      { viewport },
    )
    expect(rightClamped.x).toBe(1000 - 288 - 8)

    // Near left edge -> clamped inside left viewport margin.
    const leftClamped = computePopoverPosition(
      { left: 0, right: 40, top: 120, bottom: 144, width: 40, height: 24 },
      size,
      { viewport },
    )
    expect(leftClamped.x).toBe(8)
  })

  it('uses wider default day cells and contrast-aware solid bar colors', () => {
    expect(DEFAULT_DAY_WIDTH.day).toBeGreaterThanOrEqual(48)
    expect(DEFAULT_TASK_COLOR).toBe('#5a54f9')
    expect(DEFAULT_GROUP_COLOR).toBe('#8b86fb')
    expect(pickContrastText('#5a54f9')).toBe('#ffffff')
    expect(pickContrastText('#fde047')).toBe('#18181b')

    const wrapper = mountGantt()
    const groupBar = wrapper.findAll('.w-gantt__bar')[0]!
    expect((groupBar.element as HTMLElement).style.getPropertyValue('--w-gantt-task-color')).toBe(
      '#8b86fb',
    )
    const bar = wrapper.findAll('.w-gantt__bar')[1]!
    expect((bar.element as HTMLElement).style.getPropertyValue('--w-gantt-task-color')).toBe(
      '#4f46e5',
    )
    expect((bar.element as HTMLElement).style.getPropertyValue('--w-gantt-task-text')).toBe(
      '#ffffff',
    )
    wrapper.unmount()
  })

  it('supports per-task custom color, textColor, and progressColor overrides', () => {
    const customTasks: GanttTask[] = [
      {
        id: 'custom',
        name: 'Custom Colored',
        start: '2026-10-02',
        end: '2026-10-06',
        progress: 60,
        color: '#10b981',
        textColor: '#052e16',
        progressColor: 'rgba(5, 46, 22, 0.25)',
      },
    ]

    const wrapper = mountGantt({ tasks: customTasks })
    const style = (wrapper.get('.w-gantt__bar').element as HTMLElement).style
    expect(style.getPropertyValue('--w-gantt-task-color')).toBe('#10b981')
    expect(style.getPropertyValue('--w-gantt-task-text')).toBe('#052e16')
    expect(style.getPropertyValue('--w-gantt-task-progress')).toBe('rgba(5, 46, 22, 0.25)')
    wrapper.unmount()
  })

  it('exposes extensible header, milestone, popover, popover-footer, and loading slots', async () => {
    const slotTasks: GanttTask[] = [
      { id: 't1', name: 'Task 1', start: '2026-10-02', end: '2026-10-05', progress: 50 },
      { id: 'm1', name: 'Release', start: '2026-10-06', milestone: true },
    ]

    const wrapper = mount(Gantt, {
      props: {
        tasks: slotTasks,
        startDate: '2026-10-01',
        endDate: '2026-10-10',
        view: 'day',
        loading: true,
      },
      slots: {
        'header-primary': ({ segment }) => h('span', { class: 'custom-primary' }, segment.label),
        'header-secondary': ({ segment }) =>
          h('span', { class: 'custom-secondary' }, segment.label),
        milestone: ({ task }) => h('span', { class: 'custom-milestone' }, task.name),
        'popover-footer': ({ close }) =>
          h('button', { type: 'button', class: 'custom-footer-btn', onClick: close }, '完成'),
        loading: () => h('span', { class: 'custom-loading' }, '载入中'),
      },
      attachTo: document.body,
    })

    expect(wrapper.find('.custom-primary').exists()).toBe(true)
    expect(wrapper.find('.custom-secondary').exists()).toBe(true)
    expect(wrapper.find('.custom-milestone').text()).toBe('Release')
    expect(wrapper.find('.custom-loading').text()).toBe('载入中')

    await wrapper.setProps({ loading: false })
    await wrapper.findAll('.w-gantt__bar')[0]!.trigger('click')
    await nextTick()

    const footerBtn = document.body.querySelector<HTMLButtonElement>('.custom-footer-btn')
    expect(footerBtn?.textContent).toBe('完成')
    footerBtn?.click()
    await vi.waitFor(() => expect(popover()).toBeNull())

    wrapper.unmount()
  })

  it('allows replacing the full popover content via the #popover slot', async () => {
    const wrapper = mount(Gantt, {
      props: {
        tasks,
        startDate: '2026-10-01',
        endDate: '2026-10-10',
        view: 'day',
      },
      slots: {
        popover: ({ task, duration }) =>
          h('div', { class: 'custom-popover' }, `${task.name} (${duration}d)`),
      },
      attachTo: document.body,
    })

    await wrapper.findAll('.w-gantt__bar')[1]!.trigger('click')
    await nextTick()

    expect(document.body.querySelector('.custom-popover')?.textContent).toBe('Task A (4d)')
    wrapper.unmount()
  })

  it('collapses and expands groups', async () => {
    const wrapper = mountGantt()
    const toggle = wrapper.get('.w-gantt__toggle')

    await toggle.trigger('click')
    expect(wrapper.findAll('.w-gantt__row')).toHaveLength(1)
    expect(wrapper.emitted('expand')?.[0]).toEqual([tasks[0], false])

    await wrapper.get('.w-gantt__toggle').trigger('click')
    expect(wrapper.findAll('.w-gantt__row')).toHaveLength(3)
    expect(wrapper.emitted('expand')?.[1]).toEqual([tasks[0], true])
    wrapper.unmount()
  })

  it('renders dependency paths', () => {
    const wrapper = mountGantt()
    expect(wrapper.findAll('.w-gantt__dependency-path')).toHaveLength(1)
    wrapper.unmount()
  })

  it('emits selection changes when a task is clicked', async () => {
    const wrapper = mountGantt()
    const bars = wrapper.findAll('.w-gantt__bar')
    await bars[1]!.trigger('click')

    expect(wrapper.emitted('update:selected')?.[0]).toEqual(['a'])
    expect(wrapper.emitted('task-click')?.[0]?.[0]).toEqual(tasks[0]?.children?.[0])
    wrapper.unmount()
  })

  const contextMenuItems = [
    { key: 'edit', label: '编辑', shortcut: 'E' },
    { key: 'divider', divider: true },
    { key: 'delete', label: '删除', danger: true },
  ]

  it('opens a context menu on task right-click', async () => {
    const wrapper = mountGantt({ contextMenuItems })
    await openContextMenu(wrapper)

    expect(wrapper.emitted('task-contextmenu')).toHaveLength(1)
    expect(wrapper.emitted('task-contextmenu')?.[0]?.[0]).toEqual(tasks[0]?.children?.[0])
    expect(wrapper.emitted('update:selected')?.[0]).toEqual(['a'])
    expect(contextMenu()).not.toBeNull()
    expect(menuItemElements()).toHaveLength(2)
    expect(document.body.querySelector('.w-gantt__context-menu-divider')).not.toBeNull()
    wrapper.unmount()
  })

  it('supports context menu item factories', async () => {
    const wrapper = mountGantt({
      contextMenuItems: (task: GanttTask) => [{ key: 'rename', label: `重命名 ${task.name}` }],
    })
    await openContextMenu(wrapper)

    expect(menuItemElements()[0]?.textContent).toBe('重命名 Task A')
    wrapper.unmount()
  })

  it('emits context-menu-select and closes after choosing an item', async () => {
    const wrapper = mountGantt({ contextMenuItems })
    await openContextMenu(wrapper)

    menuItemElements()[0]!.click()
    await nextTick()

    const event = wrapper.emitted('context-menu-select')?.[0]?.[0] as GanttContextMenuSelectEvent
    expect(event.item.key).toBe('edit')
    expect(event.task).toEqual(tasks[0]?.children?.[0])
    await vi.waitFor(() => expect(contextMenu()).toBeNull())
    wrapper.unmount()
  })

  it('closes the context menu on Escape and outside pointerdown', async () => {
    const wrapper = mountGantt({ contextMenuItems })
    await openContextMenu(wrapper)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await vi.waitFor(() => expect(contextMenu()).toBeNull())

    await openContextMenu(wrapper)
    window.dispatchEvent(new Event('pointerdown'))
    await vi.waitFor(() => expect(contextMenu()).toBeNull())
    wrapper.unmount()
  })

  it('emits task-contextmenu without configured items and keeps the native menu', async () => {
    const wrapper = mountGantt()
    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 40,
      clientY: 60,
    })

    wrapper.findAll('.w-gantt__sidebar')[1]!.element.dispatchEvent(event)
    await nextTick()

    expect(wrapper.emitted('task-contextmenu')).toHaveLength(1)
    expect(contextMenu()).toBeNull()
    expect(event.defaultPrevented).toBe(false)
    wrapper.unmount()
  })

  it('supports custom context-menu slot rendered inside ContextMenu', async () => {
    const wrapper = mount(Gantt, {
      props: {
        tasks,
        startDate: '2026-10-01',
        endDate: '2026-10-31',
      },
      slots: {
        'context-menu': ({ task, select, close }) =>
          h('div', { class: 'custom-gantt-menu' }, [
            h(
              'button',
              {
                type: 'button',
                class: 'custom-gantt-action',
                onClick: () => select({ key: 'custom', label: `处理 ${task.name}` }),
              },
              `处理 ${task.name}`,
            ),
            h('button', { type: 'button', class: 'custom-gantt-close', onClick: close }, '关闭'),
          ]),
      },
      attachTo: document.body,
    })

    await openContextMenu(wrapper)
    expect(contextMenu()?.classList.contains('w-context-menu')).toBe(true)
    const actionBtn = document.body.querySelector<HTMLButtonElement>('.custom-gantt-action')
    expect(actionBtn?.textContent).toBe('处理 Task A')

    actionBtn!.click()
    await nextTick()
    const event = wrapper.emitted('context-menu-select')?.[0]?.[0] as GanttContextMenuSelectEvent
    expect(event.item.key).toBe('custom')
    expect(event.task.id).toBe('a')
    await vi.waitFor(() => expect(contextMenu()).toBeNull())
    wrapper.unmount()
  })

  it('switches view density and uses the supplied range', async () => {
    const wrapper = mountGantt()
    const timeline = wrapper.get('.w-gantt__header-timeline').element as HTMLElement
    expect(timeline.style.width).toBe(`${31 * DEFAULT_DAY_WIDTH.day}px`)
    const dayHeaders = wrapper.findAll('.w-gantt__header-cell--secondary').length

    await wrapper.setProps({ view: 'week' })
    expect(wrapper.findAll('.w-gantt__header-cell--secondary').length).toBeLessThan(dayHeaders)
    wrapper.unmount()
  })

  it('renders an empty state', () => {
    const wrapper = mount(Gantt, {
      props: {
        tasks: [],
        startDate: '2026-10-01',
        endDate: '2026-10-31',
      },
      attachTo: document.body,
    })

    expect(wrapper.find('.w-gantt__empty').exists()).toBe(true)
    wrapper.unmount()
  })

  it('uses a single roving tab stop and supports row navigation keys', async () => {
    const wrapper = mountGantt()
    const bars = wrapper.findAll('.w-gantt__bar')

    expect(bars.map((bar) => bar.attributes('tabindex'))).toEqual(['0', '-1', '-1'])

    await bars[1]!.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(bars.map((bar) => bar.attributes('tabindex'))).toEqual(['-1', '-1', '0'])

    await bars[2]!.trigger('keydown', { key: 'Home' })
    await nextTick()
    expect(bars.map((bar) => bar.attributes('tabindex'))).toEqual(['0', '-1', '-1'])

    await bars[0]!.trigger('keydown', { key: 'End' })
    await nextTick()
    expect(bars.map((bar) => bar.attributes('tabindex'))).toEqual(['-1', '-1', '0'])

    await bars[2]!.trigger('keydown', { key: 'ArrowUp' })
    await nextTick()
    expect(bars.map((bar) => bar.attributes('tabindex'))).toEqual(['-1', '0', '-1'])
    wrapper.unmount()
  })

  it('does not duplicate the task name in the accessible label', () => {
    const wrapper = mountGantt()
    const label = wrapper.findAll('.w-gantt__bar')[1]!.attributes('aria-label') ?? ''
    expect(label.match(/Task A/g)).toHaveLength(1)
    wrapper.unmount()
  })

  it('supports keyboard move and resize', async () => {
    const wrapper = mountGantt()
    const bar = wrapper.findAll('.w-gantt__bar')[1]!

    await bar.trigger('keydown', { key: 'ArrowRight' })
    await bar.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    await bar.trigger('keydown', { key: 'ArrowRight', altKey: true })

    const updates = wrapper.emitted('task-update') ?? []
    const modes = updates.map((entry) => (entry[0] as { mode: string } | undefined)?.mode)
    expect(modes).toEqual(['move', 'resize-end', 'resize-start'])
    wrapper.unmount()
  })

  it('maps the left and right resize handles to the correct drag modes', async () => {
    const wrapper = mountGantt()
    const handle = wrapper.get('.w-gantt__bar.is-draggable .w-gantt__resize-handle.is-start')

    firePointer(handle.element, 'pointerdown', { clientX: 100 })
    firePointer(window, 'pointermove', { clientX: 136 })
    firePointer(window, 'pointerup', { clientX: 136 })
    await nextTick()

    const update = wrapper.emitted('task-update')?.[0]?.[0] as
      | { mode: string; start: Date; end: Date }
      | undefined
    expect(update?.mode).toBe('resize-start')
    expect(update?.start.getDate()).toBe(2)
    expect(update?.end.getDate()).toBe(4)
    wrapper.unmount()
  })

  it('does not emit updates for a no-op drag', async () => {
    const wrapper = mountGantt()
    const handle = wrapper.get('.w-gantt__bar.is-draggable .w-gantt__resize-handle.is-end')

    firePointer(handle.element, 'pointerdown', { clientX: 100 })
    firePointer(window, 'pointerup', { clientX: 100 })
    await nextTick()

    expect(wrapper.emitted('task-update')).toBeUndefined()
    const dragEnd = wrapper.emitted('task-drag-end')?.[0]?.[0] as { changed: boolean } | undefined
    expect(dragEnd?.changed).toBe(false)
    wrapper.unmount()
  })

  it('does not start a drag or change dates before the pointer threshold', async () => {
    const wrapper = mountGantt()
    // Task A's bar. clientX 100 is inside the right edge auto-scroll band in
    // jsdom (all layout rects are zero), reproducing the reported scenario.
    const bar = wrapper.findAll('.w-gantt__bar')[1]!

    firePointer(bar.element, 'pointerdown', { clientX: 100 })
    await nextTick()

    expect(wrapper.emitted('task-drag-start')).toBeUndefined()

    firePointer(window, 'pointermove', { clientX: 102 })
    firePointer(window, 'pointerup', { clientX: 102 })
    await nextTick()

    expect(wrapper.emitted('task-drag-start')).toBeUndefined()
    expect(wrapper.emitted('task-drag')).toBeUndefined()
    expect(wrapper.emitted('task-update')).toBeUndefined()
    const dragEnd = wrapper.emitted('task-drag-end')?.[0]?.[0] as { changed: boolean } | undefined
    expect(dragEnd?.changed).toBe(false)
    wrapper.unmount()
  })

  it('starts dragging and commits only after crossing the threshold', async () => {
    const wrapper = mountGantt()
    const bar = wrapper.findAll('.w-gantt__bar')[1]!

    firePointer(bar.element, 'pointerdown', { clientX: 100 })
    firePointer(window, 'pointermove', { clientX: 103 })
    await nextTick()

    expect(wrapper.emitted('task-drag-start')).toBeUndefined()

    firePointer(window, 'pointermove', { clientX: 104 })
    await nextTick()

    expect(wrapper.emitted('task-drag-start')?.[0]).toEqual([tasks[0]?.children?.[0], 'move'])

    firePointer(window, 'pointermove', { clientX: 140 })
    firePointer(window, 'pointerup', { clientX: 140 })
    await nextTick()

    const update = wrapper.emitted('task-update')?.[0]?.[0] as
      | { mode: string; start: Date; end: Date }
      | undefined
    expect(update?.mode).toBe('move')
    expect(update?.start.getDate()).toBe(2)
    expect(update?.end.getDate()).toBe(5)
    wrapper.unmount()
  })

  it('cancels an active drag with Escape', async () => {
    const wrapper = mountGantt()
    const bar = wrapper.findAll('.w-gantt__bar')[1]!

    firePointer(bar.element, 'pointerdown', { clientX: 100 })
    firePointer(window, 'pointermove', { clientX: 140 })
    await nextTick()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()

    expect(wrapper.emitted('task-update')).toBeUndefined()
    const dragEnd = wrapper.emitted('task-drag-end')?.[0]?.[0] as
      | { changed: boolean; canceled: boolean }
      | undefined
    expect(dragEnd).toMatchObject({ changed: false, canceled: true })
    wrapper.unmount()
  })

  it('supports touch dragging once the threshold is crossed', async () => {
    const wrapper = mountGantt()
    const bar = wrapper.findAll('.w-gantt__bar')[1]!

    firePointer(bar.element, 'pointerdown', { clientX: 100, pointerType: 'touch' })
    firePointer(window, 'pointermove', { clientX: 140, pointerType: 'touch' })
    firePointer(window, 'pointerup', { clientX: 140, pointerType: 'touch' })
    await nextTick()

    const update = wrapper.emitted('task-update')?.[0]?.[0] as { start: Date } | undefined
    expect(update?.start.getDate()).toBe(2)
    wrapper.unmount()
  })

  it('ignores resize modifiers for milestones but still moves with plain arrows', async () => {
    const milestoneTasks: GanttTask[] = [
      { id: 'm', name: 'Milestone', start: '2026-10-10', milestone: true },
    ]
    const wrapper = mountGantt({ tasks: milestoneTasks })
    const bar = wrapper.get('.w-gantt__bar.is-milestone')

    expect(bar.attributes('aria-keyshortcuts')).toBe(
      'ArrowUp ArrowDown Home End ArrowLeft ArrowRight',
    )

    await bar.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    await bar.trigger('keydown', { key: 'ArrowRight', altKey: true })

    expect(wrapper.emitted('task-update')).toBeUndefined()

    await bar.trigger('keydown', { key: 'ArrowRight' })

    const update = wrapper.emitted('task-update')?.[0]?.[0] as
      | { mode: string; start: Date }
      | undefined
    expect(update?.mode).toBe('move')
    expect(update?.start.getDate()).toBe(11)
    wrapper.unmount()
  })

  it('keeps controlled selection in sync with the parent', async () => {
    const wrapper = mountGantt({ selected: 'a' })
    const bars = wrapper.findAll('.w-gantt__bar')

    await bars[2]!.trigger('click')

    expect(wrapper.emitted('update:selected')?.[0]).toEqual(['b'])
    expect(bars[1]!.attributes('aria-selected')).toBe('true')
    expect(bars[2]!.attributes('aria-selected')).toBe('false')
    wrapper.unmount()
  })

  it('respects showProgress=false', () => {
    const wrapper = mountGantt({ showProgress: false })
    expect(wrapper.findAll('.w-gantt__bar-percent')).toHaveLength(0)
    wrapper.unmount()
  })

  it('clamps excessively large ranges to maxRangeDays', () => {
    const wrapper = mount(Gantt, {
      props: {
        tasks,
        startDate: '2020-01-01',
        endDate: '2030-12-31',
        maxRangeDays: 30,
      },
    })

    const timeline = wrapper.get('.w-gantt__header-timeline').element as HTMLElement
    expect(timeline.style.width).toBe(`${30 * DEFAULT_DAY_WIDTH.day}px`)
    wrapper.unmount()
  })

  it('virtualizes task rows to the viewport plus overscan', () => {
    const manyTasks: GanttTask[] = Array.from({ length: 60 }, (_, index) => ({
      id: `task-${index}`,
      name: `Task ${index}`,
      start: '2026-10-01',
      end: '2026-10-02',
    }))

    const wrapper = mount(Gantt, {
      props: {
        tasks: manyTasks,
        startDate: '2026-10-01',
        endDate: '2026-10-31',
        height: '200px',
      },
      attachTo: document.body,
    })

    const rendered = wrapper.findAll('.w-gantt__row').length
    expect(rendered).toBeGreaterThan(0)
    expect(rendered).toBeLessThan(manyTasks.length)
    // Rendered rows keep their full logical index for accessibility.
    expect(wrapper.findAll('.w-gantt__row')[0]?.attributes('aria-rowindex')).toBe('2')
    wrapper.unmount()
  })

  it('virtualizes date columns to the viewport plus overscan', () => {
    const wrapper = mount(Gantt, {
      props: {
        tasks: [{ id: 'a', name: 'A', start: '2020-02-01', end: '2020-02-02' }],
        startDate: '2020-01-01',
        endDate: '2020-12-31',
        view: 'day',
        dayWidth: 36,
      },
    })

    const cells = wrapper.findAll('.w-gantt__grid-day').length
    expect(cells).toBeGreaterThan(0)
    expect(cells).toBeLessThan(366)
    expect(wrapper.findAll('.w-gantt__header-cell--secondary').length).toBeLessThan(366)
    wrapper.unmount()
  })

  it('resizes sidebar width by dragging the divider and updates synced elements', async () => {
    const wrapper = mountGantt({ sidebarWidth: 280 })
    const resizer = wrapper.find('.w-gantt__resizer')
    expect(resizer.exists()).toBe(true)
    expect(resizer.attributes('role')).toBe('separator')
    expect(resizer.attributes('aria-valuenow')).toBe('280')

    firePointer(resizer.element, 'pointerdown', { clientX: 280, pointerId: 1 })
    await nextTick()
    expect(wrapper.classes()).toContain('is-resizing-sidebar')
    expect(resizer.classes()).toContain('is-resizing')

    firePointer(window, 'pointermove', { clientX: 360, pointerId: 1 })
    await nextTick()

    expect(wrapper.find('.w-gantt__corner').attributes('style')).toContain('width: 360px')
    expect(wrapper.find('.w-gantt__sidebar').attributes('style')).toContain('width: 360px')
    expect(wrapper.find('.w-gantt__grid').attributes('style')).toContain('left: 360px')
    expect(resizer.attributes('style')).toContain('left: 360px')
    expect(resizer.attributes('aria-valuenow')).toBe('360')

    firePointer(window, 'pointerup', { clientX: 360, pointerId: 1 })
    await nextTick()

    expect(wrapper.classes()).not.toContain('is-resizing-sidebar')
    expect(resizer.classes()).not.toContain('is-resizing')
    const emitted = wrapper.emitted('update:sidebarWidth')
    expect(emitted?.[emitted.length - 1]).toEqual([360])
    wrapper.unmount()
  })

  it('clamps sidebar resize within minSidebarWidth and maxSidebarWidth', async () => {
    const wrapper = mountGantt({
      sidebarWidth: 240,
      minSidebarWidth: 160,
      maxSidebarWidth: 320,
    })
    const resizer = wrapper.find('.w-gantt__resizer')

    firePointer(resizer.element, 'pointerdown', { clientX: 240, pointerId: 1 })
    firePointer(window, 'pointermove', { clientX: 40, pointerId: 1 })
    await nextTick()
    expect(resizer.attributes('aria-valuenow')).toBe('160')

    firePointer(window, 'pointermove', { clientX: 900, pointerId: 1 })
    await nextTick()
    expect(resizer.attributes('aria-valuenow')).toBe('320')

    firePointer(window, 'pointerup', { clientX: 900, pointerId: 1 })
    await nextTick()
    wrapper.unmount()
  })

  it('cancels sidebar resize and restores origin width on Escape', async () => {
    const wrapper = mountGantt({ sidebarWidth: 260 })
    const resizer = wrapper.find('.w-gantt__resizer')

    firePointer(resizer.element, 'pointerdown', { clientX: 260, pointerId: 1 })
    firePointer(window, 'pointermove', { clientX: 380, pointerId: 1 })
    await nextTick()
    expect(resizer.attributes('aria-valuenow')).toBe('380')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()

    expect(wrapper.classes()).not.toContain('is-resizing-sidebar')
    expect(resizer.attributes('aria-valuenow')).toBe('260')
    expect(wrapper.find('.w-gantt__corner').attributes('style')).toContain('width: 260px')
    wrapper.unmount()
  })

  it('supports keyboard resizing and double-click reset on the sidebar divider', async () => {
    const wrapper = mountGantt({
      sidebarWidth: 280,
      minSidebarWidth: 150,
      maxSidebarWidth: 420,
    })
    const resizer = wrapper.find('.w-gantt__resizer')

    await resizer.trigger('keydown', { key: 'ArrowRight' })
    expect(resizer.attributes('aria-valuenow')).toBe('296')

    await resizer.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(resizer.attributes('aria-valuenow')).toBe('336')

    await resizer.trigger('keydown', { key: 'ArrowLeft' })
    expect(resizer.attributes('aria-valuenow')).toBe('320')

    await resizer.trigger('keydown', { key: 'Home' })
    expect(resizer.attributes('aria-valuenow')).toBe('150')

    await resizer.trigger('keydown', { key: 'End' })
    expect(resizer.attributes('aria-valuenow')).toBe('420')

    await resizer.trigger('dblclick')
    expect(resizer.attributes('aria-valuenow')).toBe('280')
    wrapper.unmount()
  })

  it('hides the sidebar divider when sidebarResizable is false', () => {
    const wrapper = mountGantt({ sidebarResizable: false })
    expect(wrapper.find('.w-gantt__resizer').exists()).toBe(false)
    wrapper.unmount()
  })

  it('hides the sidebar divider when there are no tasks and clamps initial sidebarWidth', () => {
    const empty = mountGantt({ tasks: [] })
    expect(empty.find('.w-gantt__resizer').exists()).toBe(false)
    empty.unmount()

    const clamped = mountGantt({
      sidebarWidth: 999,
      minSidebarWidth: 160,
      maxSidebarWidth: 320,
    })
    expect(clamped.find('.w-gantt__resizer').attributes('aria-valuenow')).toBe('320')
    expect(clamped.find('.w-gantt__corner').attributes('style')).toContain('width: 320px')
    clamped.unmount()
  })

  it('collapses groups when defaultExpandAll changes from true to false while respecting explicit collapsed=false', async () => {
    const nestedTasks: GanttTask[] = [
      {
        id: 'g1',
        name: 'Group 1',
        start: '2026-10-01',
        end: '2026-10-05',
        children: [{ id: 'c1', name: 'Child 1', start: '2026-10-01', end: '2026-10-02' }],
      },
      {
        id: 'g2',
        name: 'Group 2',
        start: '2026-10-01',
        end: '2026-10-05',
        collapsed: false,
        children: [{ id: 'c2', name: 'Child 2', start: '2026-10-03', end: '2026-10-04' }],
      },
    ]
    const wrapper = mountGantt({ tasks: nestedTasks, defaultExpandAll: true })
    expect(wrapper.findAll('.w-gantt__row')).toHaveLength(4)

    await wrapper.setProps({ defaultExpandAll: false })
    await nextTick()
    const names = wrapper.findAll('.w-gantt__task-name').map((el) => el.text())
    expect(names).toEqual(['Group 1', 'Group 2', 'Child 2'])
    wrapper.unmount()
  })

  it('ignores a second pointerdown while a task drag is already active', async () => {
    const wrapper = mountGantt()
    const bars = wrapper.findAll('.w-gantt__bar')
    const barA = bars[1]!
    const barB = bars[2]!

    firePointer(barA.element, 'pointerdown', { clientX: 100, pointerId: 1 })
    firePointer(window, 'pointermove', { clientX: 140, pointerId: 1 })
    await nextTick()
    expect(wrapper.emitted('task-drag-start')).toHaveLength(1)
    expect(wrapper.emitted('task-drag-start')?.[0]?.[0]).toEqual(tasks[0]?.children?.[0])

    // Second pointerdown on another bar must be ignored.
    firePointer(barB.element, 'pointerdown', { clientX: 100, pointerId: 2 })
    firePointer(window, 'pointermove', { clientX: 200, pointerId: 2 })
    firePointer(window, 'pointerup', { clientX: 200, pointerId: 2 })
    await nextTick()
    expect(wrapper.emitted('task-drag-start')).toHaveLength(1)
    expect(wrapper.emitted('task-update')).toBeUndefined()

    // Finishing the original pointer commits Task A's drag.
    firePointer(window, 'pointerup', { clientX: 140, pointerId: 1 })
    await nextTick()
    expect(wrapper.emitted('task-update')).toHaveLength(1)
    const updateEvent = wrapper.emitted('task-update')?.[0]?.[0] as { task: GanttTask } | undefined
    expect(updateEvent?.task.id).toBe('a')
    wrapper.unmount()
  })

  it('re-clamps sidebar width and aria-valuemax on container shrink and maxSidebarWidth change', async () => {
    const resizeCallbacks: ResizeObserverCallback[] = []
    const disconnect = vi.fn()
    const originalResizeObserver = globalThis.ResizeObserver

    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallbacks.push(cb)
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    try {
      const wrapper = mountGantt({
        sidebarWidth: 320,
        minSidebarWidth: 140,
        maxSidebarWidth: 600,
      })
      const scrollEl = wrapper.get('.w-gantt__scroll').element as HTMLElement
      let clientWidth = 800
      let offsetHeight = 400
      let clientHeight = 400
      Object.defineProperty(scrollEl, 'clientWidth', {
        get: () => clientWidth,
        configurable: true,
      })
      Object.defineProperty(scrollEl, 'offsetHeight', {
        get: () => offsetHeight,
        configurable: true,
      })
      Object.defineProperty(scrollEl, 'clientHeight', {
        get: () => clientHeight,
        configurable: true,
      })

      const resizer = wrapper.get('.w-gantt__resizer')
      expect(resizer.attributes('aria-valuenow')).toBe('320')
      expect((resizer.element as HTMLElement).style.bottom).toBe('0px')

      // Shrink container so available sidebar width drops to 300 - 120 = 180
      // and simulate a 10px horizontal scrollbar.
      clientWidth = 300
      clientHeight = 390
      for (const cb of resizeCallbacks) {
        cb([], {} as ResizeObserver)
      }
      await nextTick()

      expect((resizer.element as HTMLElement).style.bottom).toBe('10px')

      expect(resizer.attributes('aria-valuemax')).toBe('180')
      expect(resizer.attributes('aria-valuenow')).toBe('180')
      expect(wrapper.emitted('update:sidebarWidth')?.at(-1)).toEqual([180])

      // Shrinking maxSidebarWidth below current width clamps and emits update:sidebarWidth.
      await wrapper.setProps({ maxSidebarWidth: 160 })
      await nextTick()
      expect(resizer.attributes('aria-valuemax')).toBe('160')
      expect(resizer.attributes('aria-valuenow')).toBe('160')
      expect(wrapper.emitted('update:sidebarWidth')?.at(-1)).toEqual([160])

      wrapper.unmount()
      expect(disconnect).toHaveBeenCalled()
    } finally {
      vi.stubGlobal('ResizeObserver', originalResizeObserver)
    }
  })
})
