import { computePosition } from '@floating-ui/vue'
import type { ComputePositionReturn } from '@floating-ui/vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { vTooltip } from '../directive'

vi.mock('@floating-ui/vue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@floating-ui/vue')>()
  return {
    ...actual,
    computePosition: vi.fn(actual.computePosition),
  }
})

function queryTooltip() {
  return document.body.querySelector<HTMLElement>('.w-tooltip')
}

function makePositionResult(x: number, y: number): ComputePositionReturn {
  return {
    x,
    y,
    placement: 'top',
    strategy: 'fixed',
    middlewareData: {},
  }
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.mocked(computePosition).mockClear()
})

describe('vTooltip', () => {
  it('replaces the native title and shows a tooltip on hover', async () => {
    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button', title: '原生命名' }), [
            [vTooltip, { content: '保存', showDelay: 0 }],
          ]),
      }),
    )

    const button = wrapper.get('button')
    expect(button.attributes('title')).toBeUndefined()

    await button.trigger('pointerenter')
    await nextTick()

    const tooltip = queryTooltip()
    expect(tooltip?.textContent).toBe('保存')
    expect(tooltip?.getAttribute('role')).toBe('tooltip')
    expect(button.attributes('aria-describedby')).toBe(tooltip?.id)

    await button.trigger('pointerleave')
    await nextTick()
    expect(queryTooltip()).toBeNull()
    expect(button.attributes('aria-describedby')).toBeUndefined()

    wrapper.unmount()
    expect(wrapper.html()).toContain('title="原生命名"')
  })

  it('updates visible content and hides when disabled', async () => {
    const content = ref('第一版')
    const disabled = ref(false)

    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button' }), [
            [vTooltip, { content: content.value, disabled: disabled.value, showDelay: 0 }],
          ]),
      }),
    )

    const button = wrapper.get('button')
    await button.trigger('pointerenter')
    await nextTick()
    expect(queryTooltip()?.textContent).toBe('第一版')

    content.value = '第二版'
    await nextTick()
    expect(queryTooltip()?.textContent).toBe('第二版')

    disabled.value = true
    await nextTick()
    expect(queryTooltip()).toBeNull()

    wrapper.unmount()
  })

  it('closes on Escape until the pointer re-enters', async () => {
    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button' }), [
            [vTooltip, { content: '可关闭', showDelay: 0 }],
          ]),
      }),
    )

    const button = wrapper.get('button')
    await button.trigger('pointerenter')
    await nextTick()
    expect(queryTooltip()).not.toBeNull()

    button.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(queryTooltip()).toBeNull()

    await button.trigger('pointerenter')
    await nextTick()
    expect(queryTooltip()).not.toBeNull()

    wrapper.unmount()
  })

  it('renders an arrow by default and respects the arrow option dynamically', async () => {
    const showArrow = ref(true)
    const content = ref('带箭头')

    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button' }), [
            [vTooltip, { content: content.value, arrow: showArrow.value, showDelay: 0 }],
          ]),
      }),
    )

    const button = wrapper.get('button')
    await button.trigger('pointerenter')
    await flushPromises()
    await nextTick()

    const tooltip = queryTooltip()
    expect(tooltip?.classList.contains('has-arrow')).toBe(true)
    expect(tooltip?.classList.contains('is-ready')).toBe(true)
    const arrow = tooltip?.querySelector<HTMLElement>('.w-tooltip__arrow')
    expect(arrow?.getAttribute('aria-hidden')).toBe('true')
    expect(arrow?.style.left).toMatch(/px$/)

    content.value = '更新内容后保留箭头'
    await nextTick()
    expect(tooltip?.textContent).toBe('更新内容后保留箭头')
    expect(tooltip?.querySelector('.w-tooltip__arrow')).not.toBeNull()

    showArrow.value = false
    await nextTick()
    expect(tooltip?.classList.contains('has-arrow')).toBe(false)
    expect(tooltip?.querySelector('.w-tooltip__arrow')).toBeNull()

    wrapper.unmount()
  })

  it('removes a leaving tooltip node before re-showing to avoid duplicate ids', async () => {
    const originalGetComputedStyle = window.getComputedStyle.bind(window)
    const styleSpy = vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
      const style = originalGetComputedStyle(element)
      if (element.classList.contains('w-tooltip')) {
        return new Proxy(style, {
          get(target, prop) {
            if (prop === 'transitionDuration') return '200ms'
            const value = Reflect.get(target, prop, target)
            return typeof value === 'function' ? value.bind(target) : value
          },
        })
      }
      return style
    })

    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button' }), [
            [vTooltip, { content: '重复显示', showDelay: 0 }],
          ]),
      }),
    )

    try {
      const button = wrapper.get('button')
      await button.trigger('pointerenter')
      await flushPromises()
      await nextTick()

      const first = queryTooltip()
      expect(first).not.toBeNull()
      const id = first!.id

      await button.trigger('pointerleave')
      await nextTick()
      expect(first?.classList.contains('is-leaving')).toBe(true)

      await button.trigger('pointerenter')
      await flushPromises()
      await nextTick()

      const matches = document.body.querySelectorAll(`[id="${id}"]`)
      expect(matches).toHaveLength(1)
      expect(matches[0]).not.toBe(first)
    } finally {
      styleSpy.mockRestore()
      wrapper.unmount()
    }
  })

  it('cancels showDelay on Escape and suppresses until re-entering', async () => {
    vi.useFakeTimers()

    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button' }), [
            [vTooltip, { content: '延迟提示', showDelay: 200 }],
          ]),
      }),
    )

    const button = wrapper.get('button')
    await button.trigger('pointerenter')
    expect(queryTooltip()).toBeNull()

    button.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    vi.advanceTimersByTime(300)
    await nextTick()
    expect(queryTooltip()).toBeNull()

    await button.trigger('pointerenter')
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(queryTooltip()?.textContent).toBe('延迟提示')

    wrapper.unmount()
  })

  it('only strips native title while active and restores it when disabled', async () => {
    const disabled = ref(true)
    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button', title: '初始提示' }), [
            [vTooltip, { content: '自定义提示', disabled: disabled.value, showDelay: 0 }],
          ]),
      }),
    )

    const button = wrapper.get('button')
    expect(button.attributes('title')).toBe('初始提示')

    disabled.value = false
    await nextTick()
    expect(button.attributes('title')).toBeUndefined()

    disabled.value = true
    await nextTick()
    expect(button.attributes('title')).toBe('初始提示')

    button.element.setAttribute('title', '更新后的提示')
    wrapper.unmount()
    expect(button.element.getAttribute('title')).toBe('更新后的提示')
  })

  it('ignores out-of-order computePosition results, swallows rejections, and skips redundant updates', async () => {
    const resolvers: Array<(value: ComputePositionReturn) => void> = []
    let rejectLatest: ((reason?: unknown) => void) | undefined

    const mockCompute = vi.mocked(computePosition)
    mockCompute
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvers.push(resolve)
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvers.push(resolve)
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectLatest = reject
          }),
      )

    const offset = ref(8)
    const showDelay = ref(0)
    const wrapper = mount(
      defineComponent({
        render: () =>
          withDirectives(h('button', { type: 'button' }), [
            [vTooltip, { content: '位置竞争', offset: offset.value, showDelay: showDelay.value }],
          ]),
      }),
    )

    const button = wrapper.get('button')
    await button.trigger('pointerenter')
    expect(mockCompute).toHaveBeenCalledTimes(1)

    // Delay-only update should not call computePosition again.
    showDelay.value = 100
    await nextTick()
    expect(mockCompute).toHaveBeenCalledTimes(1)

    // Changing offset triggers a newer computePosition call.
    offset.value = 12
    await nextTick()
    expect(mockCompute).toHaveBeenCalledTimes(2)

    // Resolve newer first, then stale older call.
    resolvers[1]?.(makePositionResult(20, 30))
    await flushPromises()
    const tooltip = queryTooltip()
    expect(tooltip?.style.left).toBe('20px')
    expect(tooltip?.style.top).toBe('30px')

    resolvers[0]?.(makePositionResult(999, 999))
    await flushPromises()
    expect(tooltip?.style.left).toBe('20px')
    expect(tooltip?.style.top).toBe('30px')

    // Rejection should be caught without crashing.
    offset.value = 16
    await nextTick()
    expect(mockCompute).toHaveBeenCalledTimes(3)
    rejectLatest?.(new Error('layout failed'))
    await flushPromises()

    wrapper.unmount()
  })
})
