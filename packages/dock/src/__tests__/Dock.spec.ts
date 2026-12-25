import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick, reactive } from 'vue'
import Dock from '../Dock.vue'
import type { DockItem, DockPosition } from '../types'

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
}

function mockRects(wrapper: ReturnType<typeof mount>, size = 48, gap = 8) {
  wrapper.findAll('.w-dock__item').forEach((item, index) => {
    const offset = index * (size + gap)
    ;(item.element as HTMLElement).getBoundingClientRect = () => rect(offset, 0, size, size)
  })
}

function scaleOf(style: string | undefined): number {
  const match = /scale\(([\d.]+)\)/.exec(style ?? '')
  return match ? Number(match[1]) : Number.NaN
}

async function advanceFrames(ms: number): Promise<void> {
  const step = 16
  for (let elapsed = 0; elapsed < ms; elapsed += step) {
    vi.advanceTimersByTime(step)
    await nextTick()
  }
}

async function pointerMove(
  element: Element,
  clientX: number,
  clientY = 0,
  settleMs = 520,
): Promise<void> {
  element.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX, clientY }))
  await advanceFrames(settleMs)
}

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const basicItems: DockItem[] = [
  { label: 'Home', icon: '/icons/home.png' },
  { label: 'Divider', separator: true },
  { label: 'Docs' },
  { label: 'Settings', disabled: true },
]

describe('Dock', () => {
  it('renders items, separators, images and accessibility attributes', () => {
    const wrapper = mount(Dock, {
      props: { items: basicItems },
      attrs: { 'aria-label': 'Applications' },
    })

    const root = wrapper.get('.w-dock')
    expect(root.element.tagName).toBe('UL')
    expect(root.attributes('aria-label')).toBe('Applications')
    expect(wrapper.findAll('.w-dock__item')).toHaveLength(3)
    expect(wrapper.findAll('.w-dock__separator')).toHaveLength(1)
    expect(wrapper.get('.w-dock__separator').attributes('aria-hidden')).toBe('true')

    const items = wrapper.findAll('.w-dock__item')
    expect(items[0]?.attributes('aria-label')).toBe('Home')
    expect(items[0]?.find('.w-dock__image').attributes('src')).toBe('/icons/home.png')
    expect(items[1]?.find('.w-dock__fallback').text()).toBe('D')
    expect(items[2]?.attributes('disabled')).toBeDefined()

    wrapper.unmount()
  })

  it('applies the position class', async () => {
    const wrapper = mount(Dock, {
      props: { items: [{ label: 'Home' }], position: 'bottom' },
    })

    expect(wrapper.get('.w-dock').classes()).toContain('w-dock--bottom')

    const positions: DockPosition[] = ['top', 'left', 'right']
    for (const position of positions) {
      await wrapper.setProps({ position })
      const classes = wrapper.get('.w-dock').classes()
      expect(classes).toContain(`w-dock--${position}`)
      expect(classes).not.toContain(
        `w-dock--${position === 'top' ? 'bottom' : position === 'left' ? 'right' : 'left'}`,
      )
    }

    wrapper.unmount()
  })

  it('emits select and runs commands', async () => {
    const command = vi.fn()
    const item: DockItem = { label: 'Home', command }
    const wrapper = mount(Dock, { props: { items: [item] } })

    await wrapper.get('.w-dock__item').trigger('click')

    expect(command).toHaveBeenCalledTimes(1)
    expect(command.mock.calls[0]?.[0]).toStrictEqual(item)
    expect(command.mock.calls[0]?.[1]).toBeInstanceOf(Event)
    expect(wrapper.emitted('select')?.[0]?.[0]).toStrictEqual(item)

    wrapper.unmount()
  })

  it('activates once on Enter without a duplicate keydown handler', async () => {
    const command = vi.fn()
    const wrapper = mount(Dock, {
      props: { items: [{ label: 'Home', command }] },
    })
    const item = wrapper.get('.w-dock__item')

    // Native buttons fire `click` on Enter/Space by themselves; the component
    // must not also activate on keydown or the command runs twice.
    await item.trigger('keydown', { key: 'Enter' })
    expect(command).not.toHaveBeenCalled()

    await item.trigger('click')
    expect(command).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('opens the url in the configured target when there is no command', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(Dock, {
      props: {
        items: [{ label: 'Docs', url: 'https://example.com/docs', target: '_blank' }],
      },
    })

    await wrapper.get('.w-dock__item').trigger('click')

    expect(open).toHaveBeenCalledWith('https://example.com/docs', '_blank', 'noopener,noreferrer')
    expect(wrapper.emitted('select')).toHaveLength(1)

    wrapper.unmount()
  })

  it('blocks unsafe URL protocols and allows safe/relative URLs', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(Dock, {
      props: {
        items: [
          { label: 'JS', url: 'javascript:alert(1)' },
          { label: 'Data', url: 'data:text/html,<script>alert(1)</script>' },
          { label: 'Relative', url: '/docs/intro' },
          { label: 'Mail', url: 'mailto:hi@example.com' },
        ],
      },
    })

    const buttons = wrapper.findAll('.w-dock__item')
    await buttons[0]!.trigger('click')
    await buttons[1]!.trigger('click')
    expect(open).not.toHaveBeenCalled()

    await buttons[2]!.trigger('click')
    await buttons[3]!.trigger('click')
    expect(open).toHaveBeenNthCalledWith(1, '/docs/intro', '_self', 'noopener,noreferrer')
    expect(open).toHaveBeenNthCalledWith(2, 'mailto:hi@example.com', '_self', 'noopener,noreferrer')

    open.mockRestore()
    wrapper.unmount()
  })

  it('ignores disabled items', async () => {
    const command = vi.fn()
    const wrapper = mount(Dock, {
      props: {
        items: [{ label: 'Locked', disabled: true, command, url: 'https://example.com' }],
      },
    })

    const item = wrapper.get('.w-dock__item')
    expect(item.attributes('disabled')).toBeDefined()

    await item.trigger('click')

    expect(command).not.toHaveBeenCalled()
    expect(wrapper.emitted('select')).toBeUndefined()
    expect(wrapper.emitted('item-click')).toBeUndefined()

    wrapper.unmount()
  })

  it('magnifies items near the pointer with a smooth spring falloff', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Dock, {
      props: {
        items: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
      },
    })
    mockRects(wrapper)

    // Item centers are 24, 80 and 136. The pointer is closest to the second item.
    wrapper
      .get('.w-dock')
      .element.dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true, clientX: 90, clientY: 24 }),
      )

    // Spring ramps smoothly instead of snapping to target on the first frame.
    await advanceFrames(16)
    const midFlight = scaleOf(wrapper.findAll('.w-dock__inner')[1]?.attributes('style'))
    expect(midFlight).toBeGreaterThan(1)
    expect(midFlight).toBeLessThan(1.4)

    await advanceFrames(520)

    const tiles = wrapper.findAll('.w-dock__inner')
    const nearest = scaleOf(tiles[1]?.attributes('style'))
    const neighbour = scaleOf(tiles[0]?.attributes('style'))
    const farthest = scaleOf(tiles[2]?.attributes('style'))

    expect(nearest).toBeGreaterThan(1.5)
    expect(neighbour).toBeGreaterThan(1)
    expect(farthest).toBeGreaterThan(neighbour)
    expect(farthest).toBeLessThan(nearest)

    const wraps = wrapper.findAll('.w-dock__item-wrap')
    const translateXOf = (index: number) => {
      const match = /translate3d\((-?[\d.]+)px/.exec(wraps[index]?.attributes('style') ?? '')
      return match ? Number(match[1]) : 0
    }
    expect(wraps[1]?.attributes('style') ?? '').not.toContain('width:')
    expect(translateXOf(0)).toBeLessThan(0)
    expect(translateXOf(2)).toBeGreaterThan(translateXOf(1))

    wrapper.unmount()
  })

  it('re-measures after the items are mutated in place', async () => {
    vi.useFakeTimers()

    const items = reactive<DockItem[]>([{ label: 'A' }, { label: 'B' }])
    const wrapper = mount(Dock, { props: { items } })
    mockRects(wrapper)

    await pointerMove(wrapper.get('.w-dock').element, 24, 24)

    items.push({ label: 'C' })
    await nextTick()
    mockRects(wrapper)

    await pointerMove(wrapper.get('.w-dock').element, 136, 24)
    const scales = wrapper
      .findAll('.w-dock__inner')
      .map((tile) => scaleOf(tile.attributes('style')))
    expect(scales[2]).toBeGreaterThan(1.5)

    wrapper.unmount()
  })

  it('springs back smoothly when the pointer leaves', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Dock, {
      props: { items: [{ label: 'A' }, { label: 'B' }] },
    })
    mockRects(wrapper)

    await pointerMove(wrapper.get('.w-dock').element, 24, 24)
    expect(scaleOf(wrapper.findAll('.w-dock__inner')[0]?.attributes('style'))).toBeCloseTo(1.6, 2)

    await wrapper.get('.w-dock').trigger('pointerleave')
    await advanceFrames(32)
    const returning = scaleOf(wrapper.findAll('.w-dock__inner')[0]?.attributes('style'))
    expect(returning).toBeGreaterThan(1)
    expect(returning).toBeLessThan(1.6)

    await advanceFrames(640)
    expect(
      wrapper.findAll('.w-dock__inner').map((tile) => scaleOf(tile.attributes('style'))),
    ).toEqual([1, 1])
    expect(wrapper.get('.w-dock').classes()).not.toContain('is-magnifying')

    wrapper.unmount()
  })

  it('does not magnify disabled items', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Dock, {
      props: {
        items: [{ label: 'A' }, { label: 'B', disabled: true }, { label: 'C' }],
      },
    })
    mockRects(wrapper)

    await pointerMove(wrapper.get('.w-dock').element, 80, 24)

    const scales = wrapper
      .findAll('.w-dock__inner')
      .map((tile) => scaleOf(tile.attributes('style')))
    expect(scales[1]).toBe(1)
    expect(scales[0]).toBeGreaterThan(1)
    expect(scales[2]).toBeGreaterThan(1)

    wrapper.unmount()
  })

  it('snaps magnification immediately when reduced motion is preferred', async () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    )

    try {
      const wrapper = mount(Dock, {
        props: { items: [{ label: 'A' }, { label: 'B' }] },
      })
      mockRects(wrapper)

      wrapper
        .get('.w-dock')
        .element.dispatchEvent(
          new MouseEvent('pointermove', { bubbles: true, clientX: 24, clientY: 24 }),
        )
      await nextTick()
      expect(scaleOf(wrapper.findAll('.w-dock__inner')[0]?.attributes('style'))).toBeCloseTo(1.6, 2)

      await wrapper.get('.w-dock').trigger('pointerleave')
      await nextTick()
      expect(
        wrapper.findAll('.w-dock__inner').map((tile) => scaleOf(tile.attributes('style'))),
      ).toEqual([1, 1])

      wrapper.unmount()
    } finally {
      matchMediaSpy.mockRestore()
    }
  })

  it('renders custom item slot content with index and active state', async () => {
    const wrapper = mount(Dock, {
      props: { items: [{ label: 'A' }, { label: 'B' }] },
      slots: {
        item: ({ item, index, active }: { item: DockItem; index: number; active: boolean }) =>
          h('span', { class: 'custom-item' }, `${item.label}-${index}-${active}`),
      },
    })

    const items = wrapper.findAll('.custom-item')
    expect(items.map((item) => item.text())).toEqual(['A-0-false', 'B-1-false'])

    await wrapper.findAll('.w-dock__item')[1]?.trigger('pointerenter')
    expect(wrapper.findAll('.custom-item')[1]?.text()).toBe('B-1-true')

    wrapper.unmount()
  })

  it('renders custom icon and tooltip slots', async () => {
    const wrapper = mount(Dock, {
      props: { items: [{ label: 'Home' }] },
      slots: {
        icon: ({ item }: { item: DockItem }) => h('span', { class: 'custom-icon' }, item.label),
        tooltip: ({ item }: { item: DockItem }) =>
          h('span', { class: 'custom-tip' }, `${item.label}!`),
      },
    })

    expect(wrapper.get('.custom-icon').text()).toBe('Home')
    expect(document.body.querySelector('.custom-tip')).toBeNull()

    await wrapper.get('.w-dock__item').trigger('pointerenter')
    await nextTick()

    expect(document.body.querySelector('.custom-tip')?.textContent).toBe('Home!')
    expect(wrapper.get('.w-dock__item').attributes('aria-describedby')).toBe(
      document.body.querySelector('.w-tooltip')?.id,
    )

    await wrapper.get('.w-dock').trigger('pointerleave')
    await nextTick()
    expect(document.body.querySelector('.custom-tip')).toBeNull()

    wrapper.unmount()
  })

  it('shows the item label in the shared tooltip', async () => {
    const wrapper = mount(Dock, { props: { items: [{ label: 'Home' }] } })

    await wrapper.get('.w-dock__item').trigger('pointerenter')
    await nextTick()

    const tooltip = document.body.querySelector<HTMLElement>('.w-tooltip')
    expect(tooltip?.textContent).toBe('Home')
    expect(tooltip?.dataset.placement).toBe('top')

    wrapper.unmount()
  })

  it('renders an empty container without items', () => {
    const wrapper = mount(Dock, { props: { items: [] } })

    expect(wrapper.find('.w-dock').exists()).toBe(true)
    expect(wrapper.findAll('.w-dock__item')).toHaveLength(0)
    expect(wrapper.findAll('.w-dock__separator')).toHaveLength(0)

    wrapper.unmount()
  })

  it('uses a single shared Tooltip instance across all items and handles emoji fallback', () => {
    const wrapper = mount(Dock, {
      props: {
        items: [{ label: '🚀启动' }, { label: '设置' }, { label: '终端' }],
      },
    })

    expect(wrapper.findAll('.w-dock__fallback')[0]?.text()).toBe('🚀')
    expect(wrapper.findAllComponents({ name: 'Tooltip' }).length).toBeLessThanOrEqual(1)
    wrapper.unmount()
  })
})
