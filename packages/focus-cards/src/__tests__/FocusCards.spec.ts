import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it } from 'vite-plus/test'
import FocusCards from '../FocusCards.vue'
import type { FocusCardItem, FocusCardsExpose } from '../types'

const cards: FocusCardItem[] = [
  { id: 'a', title: '森林', src: '/a.svg' },
  { id: 'b', title: '海岸', src: '/b.svg' },
  { id: 'c', title: '城市', src: '/c.svg' },
]

describe('FocusCards', () => {
  it('renders the grid and applies layout variables', () => {
    const wrapper = mount(FocusCards, {
      props: { cards, columns: 2, gap: 12, height: 260 },
    })

    expect(wrapper.findAll('.w-focus-cards__card')).toHaveLength(3)
    expect(wrapper.findAll('.w-focus-cards__image')).toHaveLength(3)
    expect(wrapper.get('.w-focus-cards__image').attributes('alt')).toBe('森林')
    const style = wrapper.get('.w-focus-cards').attributes('style')
    expect(style).toContain('--w-focus-cards-columns: 2')
    expect(style).toContain('--w-focus-cards-gap: 12px')
    expect(style).toContain('--w-focus-cards-height: 260px')
    wrapper.unmount()
  })

  it('dims every other card while one is hovered', async () => {
    const wrapper = mount(FocusCards, { props: { cards } })
    const items = wrapper.findAll('.w-focus-cards__card')

    await items[1]!.trigger('pointerenter')

    expect(items[0]!.classes()).toContain('is-dimmed')
    expect(items[1]!.classes()).not.toContain('is-dimmed')
    expect(items[2]!.classes()).toContain('is-dimmed')
    expect(wrapper.emitted('change')?.[0]).toEqual([1])

    await wrapper.get('.w-focus-cards').trigger('pointerleave')
    expect(items[0]!.classes()).not.toContain('is-dimmed')
    expect(wrapper.emitted('change')?.at(-1)).toEqual([null])
    wrapper.unmount()
  })

  it('focuses on keyboard focus and clears after focus leaves', async () => {
    const wrapper = mount(FocusCards, {
      props: { cards },
      attachTo: document.body,
    })
    const items = wrapper.findAll('.w-focus-cards__card')

    await items[2]!.trigger('focus')
    expect(items[0]!.classes()).toContain('is-dimmed')
    expect(items[2]!.classes()).not.toContain('is-dimmed')

    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    await items[2]!.trigger('focusout', { relatedTarget: outside })
    expect(items[0]!.classes()).not.toContain('is-dimmed')

    outside.remove()
    wrapper.unmount()
  })

  it('emits select on click and exposes blur()', async () => {
    const wrapper = mount(FocusCards, { props: { cards } })
    const expose = wrapper.vm as unknown as FocusCardsExpose

    await wrapper.findAll('.w-focus-cards__card')[0]!.trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([cards[0], 0])

    await wrapper.findAll('.w-focus-cards__card')[0]!.trigger('pointerenter')
    expect(expose.focusedIndex).toBe(0)
    expose.blur()
    await wrapper.vm.$nextTick()
    expect(expose.focusedIndex).toBeNull()
    wrapper.unmount()
  })

  it('supports a custom card slot', () => {
    const wrapper = mount(FocusCards, {
      props: { cards },
      slots: {
        card: ({
          card,
          index,
          focused,
        }: {
          card: FocusCardItem
          index: number
          focused: boolean
        }) => h('span', { class: 'custom-card' }, `${card.title}-${index}-${focused}`),
      },
    })

    expect(wrapper.findAll('.custom-card').map((node) => node.text())).toEqual([
      '森林-0-false',
      '海岸-1-false',
      '城市-2-false',
    ])
    wrapper.unmount()
  })

  it('clears stale focusedIndex when cards shrink', async () => {
    const wrapper = mount(FocusCards, { props: { cards } })
    await wrapper.findAll('.w-focus-cards__card')[2]!.trigger('pointerenter')
    expect(wrapper.findAll('.w-focus-cards__card')[0]!.classes()).toContain('is-dimmed')

    await wrapper.setProps({ cards: cards.slice(0, 2) })
    expect(
      wrapper.findAll('.w-focus-cards__card').every((c) => !c.classes().includes('is-dimmed')),
    ).toBe(true)
    wrapper.unmount()
  })

  it('normalizes invalid numeric props and clamps medium breakpoint columns', () => {
    const wrapper = mount(FocusCards, {
      props: { cards, columns: 1, gap: Number.NaN, height: '280' },
    })

    const style = wrapper.get('.w-focus-cards').attributes('style')
    expect(style).toContain('--w-focus-cards-columns: 1')
    expect(style).toContain('--w-focus-cards-columns-md: 1')
    expect(style).toContain('--w-focus-cards-gap: 20px')
    expect(style).toContain('--w-focus-cards-height: 280px')
    wrapper.unmount()
  })
})
