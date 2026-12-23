import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import Tooltip from '../Tooltip.vue'

function queryTooltip() {
  return document.body.querySelector<HTMLElement>('.w-tooltip')
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('Tooltip', () => {
  it('shows on hover and hides on pointer leave', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '复制链接' },
      slots: { default: '<button type="button">复制</button>' },
    })

    const trigger = wrapper.get('.w-tooltip__trigger')
    expect(queryTooltip()).toBeNull()

    await trigger.trigger('pointerenter')
    await nextTick()

    const tooltip = queryTooltip()
    expect(tooltip).not.toBeNull()
    expect(tooltip?.textContent).toBe('复制链接')
    expect(tooltip?.getAttribute('role')).toBe('tooltip')
    expect(tooltip?.dataset.placement).toBe('top')
    expect(trigger.attributes('aria-describedby')).toBe(tooltip?.id)

    await trigger.trigger('pointerleave')
    await nextTick()

    expect(queryTooltip()).toBeNull()
    expect(trigger.attributes('aria-describedby')).toBeUndefined()

    wrapper.unmount()
  })

  it('positions against an anchor and keeps consumer describedby tokens', async () => {
    const anchor = document.createElement('button')
    anchor.setAttribute('aria-describedby', 'consumer')
    document.body.appendChild(anchor)

    const wrapper = mount(Tooltip, {
      props: { content: '焦点提示', anchor, open: true },
    })

    await nextTick()

    const tooltip = queryTooltip()
    expect(tooltip?.textContent).toBe('焦点提示')
    expect(anchor.getAttribute('aria-describedby')).toContain('consumer')
    expect(anchor.getAttribute('aria-describedby')).toContain(tooltip?.id)

    wrapper.unmount()

    expect(anchor.getAttribute('aria-describedby')).toBe('consumer')
  })

  it('respects showDelay and cancelled timers', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Tooltip, {
      props: { content: '延迟提示', showDelay: 120 },
      slots: { default: '<button type="button">触发</button>' },
    })

    const trigger = wrapper.get('.w-tooltip__trigger')
    await trigger.trigger('pointerenter')
    expect(queryTooltip()).toBeNull()

    vi.advanceTimersByTime(120)
    await nextTick()
    expect(queryTooltip()).not.toBeNull()

    await trigger.trigger('pointerleave')
    vi.advanceTimersByTime(120)
    await nextTick()
    expect(queryTooltip()).toBeNull()

    wrapper.unmount()
  })

  it('does not render while disabled or empty', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '不可见', disabled: true },
      slots: { default: '<button type="button">触发</button>' },
    })

    await wrapper.get('.w-tooltip__trigger').trigger('pointerenter')
    await nextTick()
    expect(queryTooltip()).toBeNull()

    await wrapper.setProps({ disabled: false, content: '' })
    await wrapper.get('.w-tooltip__trigger').trigger('pointerenter')
    await nextTick()
    expect(queryTooltip()).toBeNull()

    wrapper.unmount()
  })

  it('supports v-model:open', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '受控', open: false },
      slots: { default: '<button type="button">触发</button>' },
    })

    await wrapper.get('.w-tooltip__trigger').trigger('pointerenter')
    await nextTick()
    expect(wrapper.emitted('update:open')?.[0]).toEqual([true])

    await wrapper.setProps({ open: true })
    await nextTick()
    expect(queryTooltip()?.textContent).toBe('受控')

    wrapper.unmount()
  })

  it('cancels pending timers when controlled open changes externally', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Tooltip, {
      props: { content: '受控定时器', open: false, showDelay: 200 },
      slots: { default: '<button type="button">触发</button>' },
    })

    await wrapper.get('.w-tooltip__trigger').trigger('pointerenter')
    await wrapper.setProps({ open: true })
    await wrapper.setProps({ open: false })
    vi.advanceTimersByTime(300)
    await nextTick()

    expect(wrapper.emitted('update:open')).toBeUndefined()
    wrapper.unmount()
  })

  it('closes on Escape', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '按 Esc 关闭' },
      slots: { default: '<button type="button">触发</button>' },
    })

    await wrapper.get('.w-tooltip__trigger').trigger('pointerenter')
    await nextTick()
    expect(queryTooltip()).not.toBeNull()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(queryTooltip()).toBeNull()

    wrapper.unmount()
  })

  it('renders custom content and supports disabling teleport via teleportTo', async () => {
    const wrapper = mount(Tooltip, {
      attachTo: document.body,
      props: { content: 'ignored', open: true, teleportTo: false },
      slots: {
        default: '<button type="button">触发</button>',
        content: '<strong class="custom-tip">富文本</strong>',
      },
    })

    await nextTick()

    expect(wrapper.find('.w-tooltip .custom-tip').text()).toBe('富文本')

    wrapper.unmount()
  })

  it('renders a directional arrow by default and toggles it via the arrow prop', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: 'prompt text', placement: 'top-start', open: true },
      slots: { default: '<button type="button">触发</button>' },
    })

    await flushPromises()
    await nextTick()

    const tooltip = queryTooltip()
    expect(tooltip?.classList.contains('has-arrow')).toBe(true)
    expect(tooltip?.classList.contains('is-ready')).toBe(true)
    expect(tooltip?.dataset.placement).toBe('top-start')
    const arrow = tooltip?.querySelector<HTMLElement>('.w-tooltip__arrow')
    expect(arrow).not.toBeNull()
    expect(arrow?.getAttribute('aria-hidden')).toBe('true')
    expect(arrow?.style.left).toMatch(/px$/)

    await wrapper.setProps({ arrow: false })
    await nextTick()

    expect(tooltip?.classList.contains('has-arrow')).toBe(false)
    expect(tooltip?.querySelector('.w-tooltip__arrow')).toBeNull()

    await wrapper.setProps({ arrow: true })
    await nextTick()

    expect(tooltip?.classList.contains('has-arrow')).toBe(true)
    expect(tooltip?.querySelector('.w-tooltip__arrow')).not.toBeNull()
    expect(tooltip?.querySelector('.w-tooltip__surface > .w-tooltip__content')?.textContent).toBe(
      'prompt text',
    )
    expect(tooltip?.querySelector('.w-tooltip__surface > .w-tooltip__arrow')).not.toBeNull()

    wrapper.unmount()
  })

  it('wraps the floating layer in a named transition for enter and leave animations', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '平滑提示', open: true },
      slots: { default: '<button type="button">触发</button>' },
    })

    await nextTick()
    const transition = wrapper.findComponent({ name: 'Transition' })
    expect(transition.exists()).toBe(true)
    expect(transition.props('name')).toBe('w-tooltip')

    await wrapper.setProps({ open: false })
    await nextTick()
    expect(queryTooltip()).toBeNull()

    wrapper.unmount()
  })

  it('emits update:open(false) on Escape when mounted in controlled open state', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '受控提示', open: true },
      slots: { default: '<button type="button">触发</button>' },
    })

    await nextTick()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()

    expect(wrapper.emitted('update:open')).toEqual([[false]])
    wrapper.unmount()
  })

  it('stays hidden and omits trigger wrapper when anchor is null', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '锚点提示', anchor: null, open: true },
    })

    await nextTick()
    expect(wrapper.find('.w-tooltip__trigger').exists()).toBe(false)
    expect(queryTooltip()).toBeNull()
    wrapper.unmount()
  })

  it('does not reopen spontaneously after disabled toggles off', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '禁用重置' },
      slots: { default: '<button type="button">触发</button>' },
    })

    await wrapper.get('.w-tooltip__trigger').trigger('pointerenter')
    await nextTick()
    expect(queryTooltip()).not.toBeNull()

    await wrapper.setProps({ disabled: true })
    await nextTick()
    expect(queryTooltip()).toBeNull()

    await wrapper.setProps({ disabled: false })
    await nextTick()
    expect(queryTooltip()).toBeNull()
    wrapper.unmount()
  })
})
