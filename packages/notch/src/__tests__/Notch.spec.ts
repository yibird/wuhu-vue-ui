import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Notch from '../Notch.vue'
import { createSpringEvaluator } from '../spring'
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

  it('assigns sequential stagger indices to options on open', async () => {
    const wrapper = mount(Notch, {
      props: { items, fixed: false },
    })

    await wrapper.findAll('.w-notch__trigger')[0]!.trigger('click')
    await nextTick()

    const options = wrapper.findAll('.w-notch__option')
    expect(options.map((option) => option.attributes('style'))).toEqual([
      '--w-notch-option-index: 0;',
      '--w-notch-option-index: 1;',
      '--w-notch-option-index: 2;',
    ])
    wrapper.unmount()
  })

  it('projects shell transform with spring physics between closed and open boxes and cleans up on settle', async () => {
    let now = 0
    const queued: FrameRequestCallback[] = []
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      queued.push(cb)
      return queued.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})

    const wrapper = mount(Notch, {
      props: { items, fixed: false },
    })

    const shell = wrapper.get('.w-notch__shell').element as HTMLElement
    let box = { left: 482, top: 379, width: 298, height: 42 }
    vi.spyOn(shell, 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          left: box.left,
          top: box.top,
          right: box.left + box.width,
          bottom: box.top + box.height,
          width: box.width,
          height: box.height,
          x: box.left,
          y: box.top,
          toJSON: () => {},
        }) as DOMRect,
    )

    // Open: switch measured destination box before Vue flushes nextTick.
    const clickPromise = wrapper.findAll('.w-notch__trigger')[0]!.trigger('click')
    box = { left: 573, top: 257, width: 116, height: 164 }
    await clickPromise
    await nextTick()

    expect(shell.style.transformOrigin).toBe('50% 50% 0px')
    expect(shell.style.transform).toContain('translate3d(0px, 61px, 0)')
    expect(shell.style.transform).toContain('scale(')
    expect(shell.style.width).toBe('')
    expect(shell.style.height).toBe('')
    expect(queued.length).toBeGreaterThan(0)

    // Advance mid-flight: projection moves smoothly toward identity.
    now = 120
    queued.shift()?.(now)
    expect(shell.style.transform).toContain('translate3d(')
    expect(shell.style.transform).not.toContain('translate3d(0px, 61px, 0)')

    // Advance past settling duration: inline transform is cleared.
    now = 800
    queued.shift()?.(now)
    expect(shell.style.transform).toBe('')
    expect(shell.style.transformOrigin).toBe('')

    wrapper.unmount()
    vi.restoreAllMocks()
  })

  it('pops the leaving view out of layout flow during cross-fade transitions', async () => {
    const wrapper = mount(Notch, {
      props: { items, fixed: false, align: 'center' },
      global: { stubs: { transition: false } },
    })

    const triggers = wrapper.get('.w-notch__triggers').element as HTMLElement
    await wrapper.findAll('.w-notch__trigger')[0]!.trigger('click')
    await nextTick()

    expect(triggers.style.position).toBe('absolute')
    expect(triggers.style.pointerEvents).toBe('none')
    expect(triggers.style.top).toBe('50%')
    expect(triggers.style.left).toBe('50%')
    expect(triggers.style.transform).toBe('translate(-50%, -50%)')
    wrapper.unmount()
  })

  it('skips reveal and spring animation when prefers-reduced-motion matches', async () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList,
    )

    const wrapper = mount(Notch, {
      props: { items, fixed: false, reveal: true },
    })
    await nextTick()

    const shell = wrapper.get('.w-notch__shell').element as HTMLElement
    expect(shell.classList.contains('is-revealed')).toBe(false)

    await wrapper.findAll('.w-notch__trigger')[0]!.trigger('click')
    await nextTick()
    expect(shell.style.transform).toBe('')
    expect(shell.style.transformOrigin).toBe('')

    wrapper.unmount()
    matchMediaSpy.mockRestore()
  })

  it('solves underdamped spring displacement smoothly toward zero', () => {
    const evaluate = createSpringEvaluator(100, 0, { stiffness: 380, damping: 34 })
    expect(evaluate(0).value).toBe(100)
    expect(evaluate(0.1).value).toBeGreaterThan(0)
    expect(evaluate(0.1).value).toBeLessThan(100)
    expect(Math.abs(evaluate(0.6).value)).toBeLessThan(0.5)
  })
})
