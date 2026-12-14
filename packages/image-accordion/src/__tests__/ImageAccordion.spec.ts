import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it } from 'vite-plus/test'
import ImageAccordion from '../ImageAccordion.vue'
import type { ImageAccordionExpose, ImageAccordionItem } from '../types'

const items: ImageAccordionItem[] = [
  { src: '/1.svg', alt: '山景' },
  { src: '/2.svg', alt: '海岸' },
  { src: '/3.svg', alt: '森林' },
  { src: '/4.svg', alt: '城市' },
  { src: '/5.svg', alt: '星空' },
]

function flexGrow(wrapper: ReturnType<typeof mount>, index: number): number {
  const style = wrapper.findAll('.w-image-accordion__item')[index]?.attributes('style') ?? ''
  const match = /flex-grow:\s*([\d.]+)/.exec(style)
  return match ? Number(match[1]) : Number.NaN
}

describe('ImageAccordion', () => {
  it('renders every panel and exposes gap, height and radius variables', () => {
    const wrapper = mount(ImageAccordion, {
      props: { items, gap: 12, height: 240 },
    })

    const root = wrapper.get('.w-image-accordion')
    expect(wrapper.findAll('.w-image-accordion__item')).toHaveLength(5)
    expect(wrapper.findAll('.w-image-accordion__image')).toHaveLength(5)
    expect(wrapper.get('.w-image-accordion__image').attributes('alt')).toBe('山景')
    expect(wrapper.get('.w-image-accordion__image').attributes('loading')).toBe('eager')

    const style = root.attributes('style')
    expect(style).toContain('--w-image-accordion-gap: 12px')
    expect(style).toContain('--w-image-accordion-height: 240px')
    expect(style).toContain('--w-image-accordion-radius: 12px')
    wrapper.unmount()
  })

  it('expands the hovered panel and gives neighbours partial growth', async () => {
    const wrapper = mount(ImageAccordion, { props: { items } })
    const panels = wrapper.findAll('.w-image-accordion__item')

    await panels[2]!.trigger('pointerenter')

    expect(flexGrow(wrapper, 2)).toBeGreaterThan(1)
    expect(flexGrow(wrapper, 1)).toBeGreaterThan(1)
    expect(flexGrow(wrapper, 1)).toBeLessThan(flexGrow(wrapper, 2))
    expect(flexGrow(wrapper, 1)).toBeGreaterThan(flexGrow(wrapper, 0))
    expect(flexGrow(wrapper, 0)).toBeGreaterThanOrEqual(1)
    expect(flexGrow(wrapper, 0)).toBeLessThan(1.1)
    expect(wrapper.emitted('change')?.[0]).toEqual([2])
    wrapper.unmount()
  })

  it('collapses when the pointer leaves the strip', async () => {
    const wrapper = mount(ImageAccordion, { props: { items } })

    await wrapper.findAll('.w-image-accordion__item')[1]!.trigger('pointerenter')
    await wrapper.get('.w-image-accordion').trigger('pointerleave')

    expect(flexGrow(wrapper, 1)).toBe(1)
    expect(wrapper.emitted('change')?.at(-1)).toEqual([null])
    wrapper.unmount()
  })

  it('emits select on click and exposes collapse()', async () => {
    const wrapper = mount(ImageAccordion, { props: { items } })
    const expose = wrapper.vm as unknown as ImageAccordionExpose

    await wrapper.findAll('.w-image-accordion__item')[3]!.trigger('click')

    expect(wrapper.emitted('select')?.[0]).toEqual([items[3], 3])
    expect(expose.activeIndex).toBeNull()

    await wrapper.findAll('.w-image-accordion__item')[3]!.trigger('pointerenter')
    expect(expose.activeIndex).toBe(3)
    expose.collapse()
    await wrapper.vm.$nextTick()
    expect(expose.activeIndex).toBeNull()
    wrapper.unmount()
  })

  it('moves focus with arrow, Home and End keys', async () => {
    const wrapper = mount(ImageAccordion, {
      props: { items },
      attachTo: document.body,
    })
    const panels = wrapper.findAll('.w-image-accordion__item')

    await panels[2]!.trigger('focus')
    await panels[2]!.trigger('keydown', { key: 'ArrowRight' })
    expect((document.activeElement as HTMLElement)?.getAttribute('aria-label')).toBe('城市')

    await panels[2]!.trigger('keydown', { key: 'Home' })
    expect((document.activeElement as HTMLElement)?.getAttribute('aria-label')).toBe('山景')

    await panels[2]!.trigger('keydown', { key: 'End' })
    expect((document.activeElement as HTMLElement)?.getAttribute('aria-label')).toBe('星空')
    wrapper.unmount()
  })

  it('clamps numeric props and supports a custom item slot', () => {
    const wrapper = mount(ImageAccordion, {
      props: { items, gap: 40, height: '42vh' },
      slots: {
        item: ({ item, active }: { item: ImageAccordionItem; active: boolean }) =>
          h('span', { class: 'custom-panel' }, `${item.alt}-${active}`),
      },
    })

    const style = wrapper.get('.w-image-accordion').attributes('style')
    expect(style).toContain('--w-image-accordion-gap: 20px')
    expect(style).toContain('--w-image-accordion-radius: 12px')
    expect(style).toContain('--w-image-accordion-height: 42vh')
    expect(wrapper.findAll('.custom-panel')).toHaveLength(5)
    wrapper.unmount()
  })

  it('normalizes bare numeric height strings and preserves keyboard focus on pointerleave', async () => {
    const wrapper = mount(ImageAccordion, {
      props: { items, height: '240' },
      attachTo: document.body,
    })

    expect(wrapper.get('.w-image-accordion').attributes('style')).toContain(
      '--w-image-accordion-height: 240px',
    )

    const panel = wrapper.findAll('.w-image-accordion__item')[1]!
    ;(panel.element as HTMLButtonElement).focus()
    await panel.trigger('focus')
    await wrapper.get('.w-image-accordion').trigger('pointerleave')
    expect(panel.classes()).toContain('is-active')

    wrapper.unmount()
  })
})
