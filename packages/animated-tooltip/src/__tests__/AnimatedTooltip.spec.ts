import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import AnimatedTooltip from '../AnimatedTooltip.vue'
import type { AnimatedTooltipItem } from '../types'

function mockTriggerRect(element: HTMLElement, left = 100, top = 100, size = 56) {
  element.getBoundingClientRect = () =>
    ({
      left,
      top,
      width: size,
      height: size,
      right: left + size,
      bottom: top + size,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect
}

function parseTransform(style: string | undefined) {
  const translateMatch = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(style ?? '')
  const rotateMatch = /rotate\(([-\d.]+)deg\)/.exec(style ?? '')
  const scaleMatch = /scale\(([-\d.]+)\)/.exec(style ?? '')
  return {
    x: translateMatch ? Number(translateMatch[1]) : Number.NaN,
    y: translateMatch ? Number(translateMatch[2]) : Number.NaN,
    rotate: rotateMatch ? Number(rotateMatch[1]) : Number.NaN,
    scale: scaleMatch ? Number(scaleMatch[1]) : Number.NaN,
  }
}

async function advanceFrames(ms: number) {
  const step = 16
  for (let elapsed = 0; elapsed < ms; elapsed += step) {
    vi.advanceTimersByTime(step)
    await nextTick()
  }
}

const sampleItems: AnimatedTooltipItem[] = [
  { id: 1, name: '林知遥', designation: '设计系统负责人', image: '/avatars/lin.png' },
  { id: 2, name: '陈序', designation: '前端架构师' },
  { id: 3, name: '周明远', designation: '产品经理', disabled: true },
]

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('AnimatedTooltip', () => {
  it('renders overlapping avatars, fallback initials, and accessibility attributes', async () => {
    const wrapper = mount(AnimatedTooltip, {
      props: { items: sampleItems, size: 64, overlap: 20 },
      attrs: { 'aria-label': '核心团队' },
    })

    const root = wrapper.get('.w-animated-tooltip')
    expect(root.element.tagName).toBe('UL')
    expect(root.attributes('aria-label')).toBe('核心团队')
    expect(root.attributes('style')).toContain('--w-animated-tooltip-size: 64px')
    expect(root.attributes('style')).toContain('--w-animated-tooltip-overlap: 20px')

    const triggers = wrapper.findAll('.w-animated-tooltip__trigger')
    expect(triggers).toHaveLength(3)
    expect(triggers[0]?.attributes('aria-label')).toBe('林知遥 - 设计系统负责人')
    expect(triggers[0]?.find('.w-animated-tooltip__avatar').attributes('src')).toBe(
      '/avatars/lin.png',
    )
    expect(triggers[1]?.find('.w-animated-tooltip__fallback').text()).toBe('陈序')
    expect(triggers[2]?.attributes('disabled')).toBeDefined()

    // Image load failure degrades cleanly to initials.
    await triggers[0]?.get('.w-animated-tooltip__avatar').trigger('error')
    expect(triggers[0]?.find('.w-animated-tooltip__avatar').exists()).toBe(false)
    expect(triggers[0]?.find('.w-animated-tooltip__fallback').text()).toBe('林知')

    wrapper.unmount()
  })

  it('reuses Tooltip to show and hide name, designation, and glow lines', async () => {
    const wrapper = mount(AnimatedTooltip, {
      props: { items: sampleItems },
    })

    const trigger = wrapper.findAll('.w-animated-tooltip__trigger')[0]!
    expect(document.body.querySelector('.w-tooltip')).toBeNull()

    await trigger.trigger('pointerenter')
    await nextTick()

    const tooltip = document.body.querySelector<HTMLElement>('.w-tooltip')
    expect(tooltip).not.toBeNull()
    expect(tooltip?.getAttribute('role')).toBe('tooltip')
    expect(trigger.attributes('aria-describedby')).toBe(tooltip?.id)
    expect(tooltip?.querySelector('.w-animated-tooltip__name')?.textContent).toBe('林知遥')
    expect(tooltip?.querySelector('.w-animated-tooltip__designation')?.textContent).toBe(
      '设计系统负责人',
    )
    expect(tooltip?.querySelectorAll('.w-animated-tooltip__glow')).toHaveLength(2)

    await trigger.trigger('pointerleave')
    await nextTick()
    expect(document.body.querySelector('.w-tooltip')).toBeNull()

    wrapper.unmount()
  })

  it('hides the tooltip on pointerleave after clicking an avatar with the mouse', async () => {
    const wrapper = mount(AnimatedTooltip, {
      props: { items: sampleItems },
    })

    const trigger = wrapper.findAll('.w-animated-tooltip__trigger')[0]!

    await trigger.trigger('pointerenter')
    await trigger.trigger('pointerdown')
    await trigger.trigger('focus')
    await trigger.trigger('pointerup')
    await trigger.trigger('click')
    await nextTick()

    expect(wrapper.emitted('select')?.[0]?.[0]).toStrictEqual(sampleItems[0])
    expect(document.body.querySelector('.w-tooltip')).not.toBeNull()

    await trigger.trigger('pointerleave')
    await nextTick()
    expect(document.body.querySelector('.w-tooltip')).toBeNull()

    wrapper.unmount()
  })

  it('tracks pointer horizontal offset with spring rotation and translation', async () => {
    vi.useFakeTimers()

    const wrapper = mount(AnimatedTooltip, {
      props: { items: sampleItems, maxRotate: 20, maxTranslateX: 24 },
    })

    const trigger = wrapper.findAll('.w-animated-tooltip__trigger')[0]!
    mockTriggerRect(trigger.element as HTMLElement, 100, 100, 56)

    // Pointer near the right edge of the avatar (center = 128, clientX = 156 => normalized = +1).
    trigger.element.dispatchEvent(
      new MouseEvent('pointerenter', { bubbles: true, clientX: 156, clientY: 128 }),
    )
    await nextTick()

    // Initial enter frame starts scaled down & offset below resting position.
    const initialCard = document.body.querySelector<HTMLElement>('.w-animated-tooltip__card')
    const initial = parseTransform(initialCard?.getAttribute('style') ?? '')
    expect(initial.scale).toBeLessThan(1)
    expect(initial.y).toBeGreaterThan(0)

    await advanceFrames(1000)
    const rightSettled = parseTransform(
      document.body
        .querySelector<HTMLElement>('.w-animated-tooltip__card')
        ?.getAttribute('style') ?? '',
    )
    expect(rightSettled.rotate).toBeGreaterThan(15)
    expect(rightSettled.x).toBeGreaterThan(18)
    expect(rightSettled.scale).toBeCloseTo(1, 2)
    expect(rightSettled.y).toBeCloseTo(0, 1)

    // Sweep pointer to the left edge (clientX = 100 => normalized = -1).
    trigger.element.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 100, clientY: 128 }),
    )
    await advanceFrames(1000)

    const leftSettled = parseTransform(
      document.body
        .querySelector<HTMLElement>('.w-animated-tooltip__card')
        ?.getAttribute('style') ?? '',
    )
    expect(leftSettled.rotate).toBeLessThan(-15)
    expect(leftSettled.x).toBeLessThan(-18)

    wrapper.unmount()
  })

  it('emits select and active-change, supports keyboard focus, and skips disabled items', async () => {
    const wrapper = mount(AnimatedTooltip, {
      props: { items: sampleItems },
    })

    const triggers = wrapper.findAll('.w-animated-tooltip__trigger')

    await triggers[1]?.trigger('focus')
    await nextTick()
    expect(wrapper.findAll('.w-animated-tooltip__item')[1]?.classes()).toContain('is-active')
    expect(document.body.querySelector('.w-animated-tooltip__name')?.textContent).toBe('陈序')
    expect(wrapper.emitted('active-change')?.[0]).toEqual([sampleItems[1], 1])

    await triggers[1]?.trigger('click')
    expect(wrapper.emitted('select')?.[0]?.[0]).toStrictEqual(sampleItems[1])

    await triggers[1]?.trigger('blur')
    await nextTick()
    expect(document.body.querySelector('.w-tooltip')).toBeNull()
    expect(wrapper.emitted('active-change')?.at(-1)).toEqual([null, -1])

    // Disabled item ignores hover and click.
    await triggers[2]?.trigger('pointerenter')
    await triggers[2]?.trigger('click')
    await nextTick()
    expect(document.body.querySelector('.w-tooltip')).toBeNull()
    expect(wrapper.emitted('select')).toHaveLength(1)

    wrapper.unmount()
  })

  it('supports custom avatar/tooltip slots and disabling glow lines', async () => {
    const wrapper = mount(AnimatedTooltip, {
      props: { items: [sampleItems[0]!], showGlow: false },
      slots: {
        avatar: ({ item, active }: { item: AnimatedTooltipItem; active: boolean }) =>
          h('span', { class: 'custom-avatar' }, `${item.name}-${active}`),
        tooltip: ({ item }: { item: AnimatedTooltipItem }) =>
          h('span', { class: 'custom-tip' }, `成员：${item.name}`),
      },
    })

    expect(wrapper.get('.custom-avatar').text()).toBe('林知遥-false')

    await wrapper.get('.w-animated-tooltip__trigger').trigger('pointerenter')
    await nextTick()

    expect(wrapper.get('.custom-avatar').text()).toBe('林知遥-true')
    expect(document.body.querySelector('.custom-tip')?.textContent).toBe('成员：林知遥')
    expect(document.body.querySelectorAll('.w-animated-tooltip__glow')).toHaveLength(0)

    wrapper.unmount()
  })

  it('disables spring tilt and bounce when reduced motion is preferred', async () => {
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
      const wrapper = mount(AnimatedTooltip, {
        props: { items: [sampleItems[0]!] },
      })
      const trigger = wrapper.get('.w-animated-tooltip__trigger')
      mockTriggerRect(trigger.element as HTMLElement, 100, 100, 56)

      trigger.element.dispatchEvent(
        new MouseEvent('pointerenter', { bubbles: true, clientX: 156, clientY: 128 }),
      )
      await nextTick()

      const card = document.body.querySelector<HTMLElement>('.w-animated-tooltip__card')
      const parsed = parseTransform(card?.getAttribute('style') ?? '')
      expect(parsed.x).toBe(0)
      expect(parsed.y).toBe(0)
      expect(parsed.rotate).toBe(0)
      expect(parsed.scale).toBe(1)

      wrapper.unmount()
    } finally {
      matchMediaSpy.mockRestore()
    }
  })

  it('renders cleanly with an empty items array', () => {
    const wrapper = mount(AnimatedTooltip, { props: { items: [] } })
    expect(wrapper.find('.w-animated-tooltip').exists()).toBe(true)
    expect(wrapper.findAll('.w-animated-tooltip__item')).toHaveLength(0)
    wrapper.unmount()
  })

  it('tracks active item by id across reorders and handles emoji initials safely', async () => {
    const wrapper = mount(AnimatedTooltip, {
      props: {
        items: [
          { id: 'a', name: '🚀星际' },
          { id: 'b', name: '林知遥' },
        ],
      },
    })

    expect(wrapper.findAll('.w-animated-tooltip__fallback')[0]?.text()).toBe('🚀星')

    await wrapper.findAll('.w-animated-tooltip__trigger')[0]?.trigger('pointerenter')
    await nextTick()
    expect(document.body.querySelector('.w-animated-tooltip__name')?.textContent).toBe('🚀星际')

    await wrapper.setProps({
      items: [
        { id: 'b', name: '林知遥' },
        { id: 'a', name: '🚀星际' },
      ],
    })
    await nextTick()
    expect(wrapper.findAll('.w-animated-tooltip__item')[1]?.classes()).toContain('is-active')
    expect(document.body.querySelector('.w-animated-tooltip__name')?.textContent).toBe('🚀星际')

    wrapper.unmount()
  })
})
