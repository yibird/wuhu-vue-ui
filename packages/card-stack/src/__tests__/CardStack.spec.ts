import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import CardStack from '../CardStack.vue'
import type { CardStackExpose, CardStackItem } from '../types'

const items: CardStackItem[] = [
  { id: 'a', name: 'Lin', designation: '设计', content: '第一条评价' },
  { id: 'b', name: 'Mia', designation: '前端', content: '第二条评价' },
  { id: 'c', name: 'Chen', designation: '后端', content: '第三条评价' },
]

afterEach(() => {
  vi.useRealTimers()
})

describe('CardStack', () => {
  it('renders stacked cards with the first item in front', () => {
    const wrapper = mount(CardStack, {
      props: { items, offset: 12, scaleFactor: 0.08, autoplay: false },
    })

    const cards = wrapper.findAll('.w-card-stack__card')
    expect(cards).toHaveLength(3)
    expect(cards[0]!.classes()).toContain('is-active')
    expect(cards[0]!.attributes('style')).toContain('z-index: 3')
    expect(cards[1]!.attributes('style')).toContain('top: -12px')
    expect(cards[1]!.attributes('style')).toContain('scale(0.92)')
    expect(cards[0]!.text()).toContain('第一条评价')
    wrapper.unmount()
  })

  it('rotates the last card to the front through next()', async () => {
    const wrapper = mount(CardStack, { props: { items, autoplay: false } })
    const expose = wrapper.vm as unknown as CardStackExpose

    expose.next()
    await nextTick()

    const cards = wrapper.findAll('.w-card-stack__card')
    expect(cards[0]!.text()).toContain('第三条评价')
    expect(wrapper.emitted('change')?.[0]).toEqual([items[2]])

    expose.next()
    await nextTick()
    expect(wrapper.findAll('.w-card-stack__card')[0]!.text()).toContain('第二条评价')
    wrapper.unmount()
  })

  it('auto-rotates on the configured interval and pauses on demand', async () => {
    vi.useFakeTimers()
    const wrapper = mount(CardStack, { props: { items, interval: 1000 } })
    const expose = wrapper.vm as unknown as CardStackExpose

    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(wrapper.emitted('change')).toHaveLength(1)

    expose.pause()
    vi.advanceTimersByTime(3000)
    await nextTick()
    expect(wrapper.emitted('change')).toHaveLength(1)

    expose.resume()
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(wrapper.emitted('change')).toHaveLength(2)
    wrapper.unmount()
  })

  it('pauses while hovered and resumes after the pointer leaves', async () => {
    vi.useFakeTimers()
    const wrapper = mount(CardStack, { props: { items, interval: 1000 } })
    const root = wrapper.get('.w-card-stack')

    await root.trigger('pointerenter')
    vi.advanceTimersByTime(2000)
    expect(wrapper.emitted('change')).toBeUndefined()

    await root.trigger('pointerleave')
    vi.advanceTimersByTime(1000)
    expect(wrapper.emitted('change')).toHaveLength(1)
    wrapper.unmount()
  })

  it('renders the card slot with stack position and active flag', () => {
    const wrapper = mount(CardStack, {
      props: { items, autoplay: false },
      slots: {
        card: ({ item, index, active }: { item: CardStackItem; index: number; active: boolean }) =>
          h('span', { class: 'custom-card' }, `${item.name}-${index}-${active}`),
      },
    })

    expect(wrapper.findAll('.custom-card').map((node) => node.text())).toEqual([
      'Lin-0-true',
      'Mia-1-false',
      'Chen-2-false',
    ])
    wrapper.unmount()
  })

  it('tracks hover and focus pause states independently and reacts to pauseOnHover changes', async () => {
    vi.useFakeTimers()
    const wrapper = mount(CardStack, {
      props: { items, interval: 1000, autoplay: true, pauseOnHover: true },
    })

    await wrapper.trigger('focusin')
    await wrapper.trigger('pointerenter')
    await wrapper.trigger('pointerleave')
    vi.advanceTimersByTime(1500)
    expect(wrapper.emitted('change')).toBeUndefined()

    await wrapper.setProps({ pauseOnHover: false })
    vi.advanceTimersByTime(1100)
    expect(wrapper.emitted('change')).toHaveLength(1)

    wrapper.unmount()
    vi.useRealTimers()
  })

  it('guards NaN interval and computes headroom CSS variable', async () => {
    vi.useFakeTimers()
    const wrapper = mount(CardStack, {
      props: { items, interval: Number.NaN, offset: 12, width: '360', height: '220' },
    })

    const style = wrapper.get('.w-card-stack').attributes('style')
    expect(style).toContain('--w-card-stack-headroom: 24px')
    expect(style).toContain('width: 360px')
    expect(style).toContain('height: 220px')

    vi.advanceTimersByTime(1000)
    expect(wrapper.emitted('change')).toBeUndefined()
    vi.advanceTimersByTime(4000)
    expect(wrapper.emitted('change')).toHaveLength(1)

    wrapper.unmount()
    vi.useRealTimers()
  })
})
