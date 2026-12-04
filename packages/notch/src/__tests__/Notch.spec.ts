import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import Notch from '../Notch.vue'
import type { NotchItem } from '../types'

const items: NotchItem[] = [
  {
    id: 'theme',
    label: '主题',
    icon: '🎨',
    options: [
      { id: 'light', label: '亮色' },
      { id: 'dark', label: '暗色' },
      { id: 'auto', label: '跟随系统' },
    ],
  },
  {
    id: 'align',
    label: '对齐',
    defaultValue: 'center',
    options: [
      { id: 'left', label: '左对齐' },
      { id: 'center', label: '居中' },
      { id: 'right', label: '右对齐' },
    ],
  },
]

afterEach(() => {
  document.body.innerHTML = ''
})

describe('Notch', () => {
  it('renders triggers, selected values and dividers', () => {
    const wrapper = mount(Notch, {
      props: { items, fixed: false, align: 'end', offset: 24 },
    })

    const triggers = wrapper.findAll('.w-notch__trigger')
    expect(triggers).toHaveLength(2)
    expect(triggers[0]!.text()).toContain('主题')
    expect(triggers[0]!.text()).toContain('亮色')
    expect(triggers[1]!.text()).toContain('居中')
    expect(wrapper.findAll('.w-notch__divider')).toHaveLength(1)
    expect(wrapper.get('.w-notch').classes()).toContain('w-notch--end')
    expect(wrapper.get('.w-notch').classes()).toContain('w-notch--bottom')
    expect(wrapper.get('.w-notch').classes()).toContain('w-notch--open-top')
    expect(wrapper.get('.w-notch').classes()).not.toContain('w-notch--fixed')
    expect(wrapper.get('.w-notch').attributes('style')).toContain('--w-notch-offset: 24px')
    wrapper.unmount()
  })

  it('derives the open direction from position', () => {
    const up = mount(Notch, {
      props: { items, fixed: false },
    })
    expect(up.get('.w-notch').classes()).toContain('w-notch--open-top')
    up.unmount()

    const down = mount(Notch, {
      props: { items, fixed: false, position: 'top' },
    })
    expect(down.get('.w-notch').classes()).toContain('w-notch--open-bottom')
    down.unmount()
  })

  it('opens a listbox, selects an option and closes', async () => {
    const wrapper = mount(Notch, {
      props: { items, fixed: false },
      attachTo: document.body,
    })

    await wrapper.findAll('.w-notch__trigger')[0]!.trigger('click')
    await nextTick()

    const panel = wrapper.get('.w-notch__panel')
    expect(panel.attributes('role')).toBe('listbox')
    const options = wrapper.findAll('.w-notch__option')
    expect(options).toHaveLength(3)
    expect(options[0]!.attributes('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(options[0]!.element)

    await options[1]!.trigger('click')
    await nextTick()

    expect(wrapper.emitted('change')?.[0]).toEqual(['theme', 'dark', items[0]!.options[1]])
    expect(wrapper.find('.w-notch__panel').exists()).toBe(false)
    expect(wrapper.findAll('.w-notch__trigger')[0]!.text()).toContain('暗色')
    wrapper.unmount()
  })

  it('respects controlled values and keeps the panel open when closeOnSelect is false', async () => {
    const controlled: NotchItem[] = [{ ...items[0]!, value: 'light', onChange: () => {} }]
    const wrapper = mount(Notch, {
      props: { items: controlled, fixed: false, closeOnSelect: false },
    })

    await wrapper.get('.w-notch__trigger').trigger('click')
    const options = wrapper.findAll('.w-notch__option')
    await options[1]!.trigger('click')
    await nextTick()

    expect(wrapper.emitted('change')?.[0]).toEqual(['theme', 'dark', controlled[0]!.options[1]])
    expect(wrapper.find('.w-notch__panel').exists()).toBe(true)
    expect(wrapper.findAll('.w-notch__option')[0]!.attributes('aria-selected')).toBe('true')

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(wrapper.get('.w-notch__trigger').text()).toContain('亮色')
    wrapper.unmount()
  })

  it('closes on Escape and outside pointerdown, restoring trigger focus', async () => {
    const wrapper = mount(Notch, {
      props: { items, fixed: false },
      attachTo: document.body,
    })
    const trigger = wrapper.findAll('.w-notch__trigger')[0]!

    await trigger.trigger('click')
    await nextTick()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()

    expect(wrapper.find('.w-notch__panel').exists()).toBe(false)
    expect((document.activeElement as HTMLElement | null)?.getAttribute('aria-label')).toBe('主题')

    await trigger.trigger('click')
    await nextTick()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(wrapper.find('.w-notch__panel').exists()).toBe(false)
    wrapper.unmount()
  })

  it('moves option focus with arrow, Home and End keys', async () => {
    const wrapper = mount(Notch, {
      props: { items, fixed: false },
      attachTo: document.body,
    })

    await wrapper.findAll('.w-notch__trigger')[1]!.trigger('click')
    await nextTick()

    const panel = wrapper.get('.w-notch__panel')
    const options = wrapper.findAll('.w-notch__option')
    expect(document.activeElement).toBe(options[1]!.element)

    await panel.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(options[2]!.element)

    await panel.trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(options[0]!.element)

    await panel.trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(options[2]!.element)
    wrapper.unmount()
  })
})
