import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it } from 'vite-plus/test'
import Marquee from '../Marquee.vue'
import type { MarqueeProps } from '../types'

function mountMarquee(props: Partial<MarqueeProps> = {}, text = 'Item') {
  return mount(Marquee, {
    props,
    slots: { default: () => h('span', { class: 'item' }, text) },
  })
}

describe('Marquee', () => {
  it('renders the minimum number of copies and hides clones from assistive tech', () => {
    const wrapper = mountMarquee()
    const copies = wrapper.findAll('.w-marquee__copy')

    expect(wrapper.classes()).toContain('w-marquee')
    expect(copies).toHaveLength(4)
    expect(copies[0].attributes('aria-hidden')).toBeUndefined()
    expect(copies[0].attributes()).not.toHaveProperty('inert')
    expect(copies[1].attributes('aria-hidden')).toBe('true')
    expect(copies[1].attributes()).toHaveProperty('inert')
    expect(copies[1].text()).toBe('Item')
    wrapper.unmount()
  })

  it('maps direction to vertical and reverse classes', () => {
    const left = mountMarquee({ direction: 'left' })
    expect(left.classes()).not.toContain('w-marquee--vertical')
    expect(left.classes()).not.toContain('is-reverse')

    const right = mountMarquee({ direction: 'right' })
    expect(right.classes()).not.toContain('w-marquee--vertical')
    expect(right.classes()).toContain('is-reverse')

    const up = mountMarquee({ direction: 'up' })
    expect(up.classes()).toContain('w-marquee--vertical')
    expect(up.classes()).not.toContain('is-reverse')

    const down = mountMarquee({ direction: 'down' })
    expect(down.classes()).toContain('w-marquee--vertical')
    expect(down.classes()).toContain('is-reverse')
  })

  it('normalizes numeric duration and gap into CSS values', () => {
    const wrapper = mountMarquee({ duration: 12.5, gap: 20 })

    expect(wrapper.element.style.getPropertyValue('--w-marquee-duration')).toBe('12.5s')
    expect(wrapper.element.style.getPropertyValue('--w-marquee-gap')).toBe('20px')
    wrapper.unmount()
  })

  it('passes CSS duration and gap strings through', () => {
    const wrapper = mountMarquee({ duration: '1500ms', gap: '1rem' })

    expect(wrapper.element.style.getPropertyValue('--w-marquee-duration')).toBe('1500ms')
    expect(wrapper.element.style.getPropertyValue('--w-marquee-gap')).toBe('1rem')
    wrapper.unmount()
  })

  it('treats numeric strings as seconds and pixels', () => {
    const wrapper = mountMarquee({ duration: '20', gap: '12' })

    expect(wrapper.element.style.getPropertyValue('--w-marquee-duration')).toBe('20s')
    expect(wrapper.element.style.getPropertyValue('--w-marquee-gap')).toBe('12px')
    wrapper.unmount()
  })

  it('adds the hover pause class only when requested', () => {
    expect(mountMarquee().classes()).not.toContain('is-pause-on-hover')
    expect(mountMarquee({ pauseOnHover: true }).classes()).toContain('is-pause-on-hover')
  })

  it('clamps invalid repeat values to one copy', () => {
    const wrapper = mountMarquee({ repeat: 0 })
    expect(wrapper.findAll('.w-marquee__copy')).toHaveLength(1)
    wrapper.unmount()
  })

  it('merges class and data attributes on the root', () => {
    const wrapper = mount(Marquee, {
      attrs: { class: 'custom-marquee', 'data-test': 'marquee' },
      slots: { default: () => h('span', 'Item') },
    })

    expect(wrapper.classes()).toContain('custom-marquee')
    expect(wrapper.attributes('data-test')).toBe('marquee')
    wrapper.unmount()
  })
})
