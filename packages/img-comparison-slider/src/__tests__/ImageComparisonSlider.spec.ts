import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import ImageComparisonSlider from '../ImageComparisonSlider.vue'

function pointer(type: string, init: Record<string, unknown>) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(event, { button: 0, pointerId: 1, clientX: 20, ...init })
  return event
}

describe('ImageComparisonSlider', () => {
  it('applies semantic classes and styles to internal parts', () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: {
        before: '/before.png',
        after: '/after.png',
        classes: {
          root: 'custom-root',
          before: 'custom-before',
          after: 'custom-after',
          image: 'custom-image',
          handle: 'custom-handle',
          line: 'custom-line',
          knob: 'custom-knob',
        },
        styles: {
          root: { padding: '2px' },
          line: { width: '3px' },
          knob: { color: 'rgb(1, 2, 3)' },
          handle: { color: 'rgb(4, 5, 6)' },
        },
      },
    })

    expect(wrapper.get('.w-img-comparison-slider').classes()).toContain('custom-root')
    expect(wrapper.get('.w-img-comparison-slider__layer--before').classes()).toContain(
      'custom-before',
    )
    expect(wrapper.get('.w-img-comparison-slider__layer--after').classes()).toContain(
      'custom-after',
    )
    expect(wrapper.get('.custom-before img').classes()).toContain('custom-image')
    expect(wrapper.get('.w-img-comparison-slider__handle').classes()).toContain('custom-handle')
    expect(wrapper.get('.w-img-comparison-slider__line').classes()).toContain('custom-line')
    expect(wrapper.get('.w-img-comparison-slider__knob').classes()).toContain('custom-knob')

    const root = wrapper.get('.w-img-comparison-slider').element as HTMLElement
    const line = wrapper.get('.w-img-comparison-slider__line').element as HTMLElement
    const knob = wrapper.get('.w-img-comparison-slider__knob').element as HTMLElement
    expect(root.style.padding).toBe('2px')
    expect(line.style.width).toBe('3px')
    expect(knob.style.color).toBe('rgb(1, 2, 3)')
    expect(wrapper.get('[role="slider"]').attributes('aria-label')).toBe('图片对比滑块')

    wrapper.unmount()
  })

  it('supports keyboard navigation in uncontrolled mode', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { keyboardStep: 5 },
    })
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:value')?.[0]).toEqual([55])
    expect(wrapper.emitted('change')?.[0]).toEqual([55])

    await slider.trigger('keydown', { key: 'Home' })
    expect(wrapper.emitted('update:value')?.[1]).toEqual([0])

    await slider.trigger('keydown', { key: 'End' })
    expect(wrapper.emitted('update:value')?.[2]).toEqual([100])
    expect(slider.attributes('aria-valuenow')).toBe('100')
    expect(wrapper.emitted('dragstart')).toBeUndefined()
    expect(wrapper.emitted('dragend')).toBeUndefined()
  })

  it('does not emit while disabled', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { disabled: true },
    })

    await wrapper.get('[role="slider"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.emitted('update:value')).toBeUndefined()
  })

  it('reverts when a controlled parent rejects the update', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { value: 50, keyboardStep: 5 },
    })
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:value')?.[0]).toEqual([55])
    expect(slider.attributes('aria-valuenow')).toBe('50')
  })

  it('updates its position when the model changes', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { value: 20 },
    })

    await wrapper.setProps({ value: 75 })
    expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('75')
  })

  it('exposes vertical orientation', () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { direction: 'vertical' },
    })

    expect(wrapper.get('[role="slider"]').attributes('aria-orientation')).toBe('vertical')
  })

  it('uses the arrow keys that match the slider direction', async () => {
    const horizontal = mount(ImageComparisonSlider, { props: { keyboardStep: 5 } })
    const horizontalSlider = horizontal.get('[role="slider"]')

    await horizontalSlider.trigger('keydown', { key: 'ArrowRight' })
    expect(horizontal.emitted('update:value')?.[0]).toEqual([55])

    await horizontalSlider.trigger('keydown', { key: 'ArrowUp' })
    expect(horizontal.emitted('update:value')).toHaveLength(1)
    horizontal.unmount()

    const vertical = mount(ImageComparisonSlider, {
      props: { direction: 'vertical', keyboardStep: 5 },
    })
    const verticalSlider = vertical.get('[role="slider"]')

    await verticalSlider.trigger('keydown', { key: 'ArrowUp' })
    expect(vertical.emitted('update:value')?.[0]).toEqual([45])

    await verticalSlider.trigger('keydown', { key: 'ArrowDown' })
    expect(vertical.emitted('update:value')?.[1]).toEqual([50])

    await verticalSlider.trigger('keydown', { key: 'ArrowRight' })
    expect(vertical.emitted('update:value')).toHaveLength(2)
    vertical.unmount()
  })

  it('clips both layers at 0% and 100%', async () => {
    const wrapper = mount(ImageComparisonSlider)
    const beforeLayer = wrapper.get('.w-img-comparison-slider__layer--before')
    const afterLayer = wrapper.get('.w-img-comparison-slider__layer--after')
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'Home' })
    expect(beforeLayer.attributes('style')).toContain('inset(0 100% 0 0)')
    expect(afterLayer.attributes('style')).toContain('inset(0 0 0 0%)')
    expect(slider.attributes('aria-valuenow')).toBe('0')
    expect(slider.attributes('aria-valuetext')).toBe('0%')

    await slider.trigger('keydown', { key: 'End' })
    expect(beforeLayer.attributes('style')).toContain('inset(0 0% 0 0)')
    expect(afterLayer.attributes('style')).toContain('inset(0 0 0 100%)')
    expect(slider.attributes('aria-valuenow')).toBe('100')
    expect(slider.attributes('aria-valuetext')).toBe('100%')
  })

  it('keeps fractional precision in aria values', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { keyboardStep: 0.1 },
    })
    const slider = wrapper.get('[role="slider"]')

    for (let index = 0; index < 4; index += 1) {
      await slider.trigger('keydown', { key: 'ArrowRight' })
    }

    expect(wrapper.emitted('update:value')?.at(-1)).toEqual([50.4])
    expect(slider.attributes('aria-valuenow')).toBe('50.4')
    expect(slider.attributes('aria-valuetext')).toBe('50.4%')
  })

  it('hides broken images, shows a placeholder and emits the error side', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { before: '/missing-before.png', after: '/after.png' },
    })
    const beforeLayer = wrapper.get('.w-img-comparison-slider__layer--before')

    await beforeLayer.get('img').trigger('error')

    expect(beforeLayer.find('img').exists()).toBe(false)
    expect(beforeLayer.classes()).toContain('has-image-error')
    expect(wrapper.find('.w-img-comparison-slider__layer--after img').exists()).toBe(true)
    expect(wrapper.emitted('error')?.[0]?.[0]).toBe('before')
  })

  it('restores the failed image when its source changes', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { before: '/missing-before.png' },
    })
    const beforeLayer = wrapper.get('.w-img-comparison-slider__layer--before')

    await beforeLayer.get('img').trigger('error')
    expect(beforeLayer.find('img').exists()).toBe(false)

    await wrapper.setProps({ before: '/recovered-before.png' })
    expect(beforeLayer.find('img').exists()).toBe(true)
    expect(beforeLayer.classes()).not.toContain('has-image-error')
  })

  it('ignores clicks on the image area and only updates position when dragging the handle', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
      props: { before: '/before.png', after: '/after.png' },
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    // Clicking image layers or root does nothing.
    wrapper
      .get('.w-img-comparison-slider__layer--before')
      .element.dispatchEvent(pointer('pointerdown', { clientX: 20 }))
    root.element.dispatchEvent(pointer('pointerdown', { clientX: 80 }))
    expect(wrapper.emitted('dragstart')).toBeUndefined()
    expect(wrapper.emitted('update:value')).toBeUndefined()

    // Grabbing the handle off-center (55 vs 50) does not jump on pointerdown.
    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 55 }))
    expect(wrapper.emitted('dragstart')?.[0]).toEqual([50])
    expect(wrapper.emitted('update:value')).toBeUndefined()

    // Dragging left by 25px moves smoothly from 50% to 25%.
    window.dispatchEvent(pointer('pointermove', { clientX: 30 }))
    expect(wrapper.emitted('update:value')?.[0]).toEqual([25])
    expect(wrapper.emitted('change')?.[0]).toEqual([25])

    window.dispatchEvent(pointer('pointerup', { clientX: 30 }))
    await nextTick()
    expect(wrapper.emitted('dragend')?.[0]).toEqual([25])
    wrapper.unmount()
  })

  it('restores the previous value when a pointer gesture is canceled', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 50 }))
    window.dispatchEvent(pointer('pointermove', { clientX: 20 }))
    expect(wrapper.emitted('update:value')?.[0]).toEqual([20])

    window.dispatchEvent(pointer('pointercancel', { clientX: 0, clientY: 0 }))
    await nextTick()

    expect(wrapper.emitted('update:value')?.at(-1)).toEqual([50])
    expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('50')
    wrapper.unmount()
  })

  it('does not hijack pointer interactions from interactive slot content', () => {
    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
      slots: {
        before: () => h('button', { class: 'slot-action', type: 'button' }, '播放'),
      },
    })
    const root = wrapper.get('.w-img-comparison-slider')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    wrapper.get('.slot-action').element.dispatchEvent(pointer('pointerdown', { clientX: 20 }))

    expect(wrapper.emitted('update:value')).toBeUndefined()
    expect(wrapper.emitted('dragstart')).toBeUndefined()
    wrapper.unmount()
  })

  it('emits dragstart with the value before the pointer moves the divider', () => {
    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 50 }))
    window.dispatchEvent(pointer('pointermove', { clientX: 20 }))

    expect(wrapper.emitted('dragstart')?.[0]).toEqual([50])
    expect(wrapper.emitted('update:value')?.[0]).toEqual([20])

    window.dispatchEvent(pointer('pointerup', { clientX: 20 }))
    wrapper.unmount()
  })

  it('stops an active drag once when disabled mid-gesture', async () => {
    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 50 }))
    window.dispatchEvent(pointer('pointermove', { clientX: 20 }))
    expect(wrapper.emitted('update:value')?.[0]).toEqual([20])
    const updatesWhileDragging = wrapper.emitted('update:value')?.length

    await wrapper.setProps({ disabled: true })
    expect(wrapper.emitted('dragend')).toHaveLength(1)
    expect(wrapper.emitted('dragend')?.[0]).toEqual([20])

    window.dispatchEvent(pointer('pointermove', { clientX: 80 }))
    window.dispatchEvent(pointer('pointerup', { clientX: 80 }))
    await nextTick()

    expect(wrapper.emitted('update:value')?.length).toBe(updatesWhileDragging)
    expect(wrapper.emitted('dragend')).toHaveLength(1)
    wrapper.unmount()
  })

  it('fills the container height when aspectRatio is auto', () => {
    const wrapper = mount(ImageComparisonSlider, {
      props: { aspectRatio: 'auto', direction: 'vertical' },
    })

    const root = wrapper.element as HTMLElement
    expect(root.style.aspectRatio).toBe('auto')
    expect(root.style.height).toBe('100%')

    wrapper.unmount()
  })

  it('bends the divider into an elastic Bezier curve while dragging and settles straight', async () => {
    const rafCallbacks: FrameRequestCallback[] = []
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    let now = 1000
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => now)

    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 300,
        height: 200,
        right: 300,
        bottom: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 150 }))
    now += 200
    window.dispatchEvent(pointer('pointermove', { clientX: 240 }))
    await nextTick()

    expect(root.classes()).toContain('is-dragging')
    expect(root.classes()).toContain('is-bent')
    const curvePath = wrapper.get('.w-img-comparison-slider__curve-stroke').attributes('d')
    expect(curvePath).toContain(' Q ')
    expect(wrapper.get('.w-img-comparison-slider__layer--before').attributes('style')).toContain(
      'path(',
    )

    // Slow release (no flick) — spring settles back to straight divider
    now += 200
    window.dispatchEvent(pointer('pointerup', { clientX: 240 }))
    await nextTick()
    expect(root.classes()).not.toContain('is-dragging')

    let frameTime = 16
    for (let i = 0; i < 120 && rafCallbacks.length > 0; i += 1) {
      const cb = rafCallbacks.shift()!
      frameTime += 16
      cb(frameTime)
    }
    await nextTick()

    expect(root.classes()).not.toContain('is-bent')
    expect(wrapper.find('.w-img-comparison-slider__curve').exists()).toBe(false)
    expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('80')

    wrapper.unmount()
    rafSpy.mockRestore()
    cancelSpy.mockRestore()
    nowSpy.mockRestore()
  })

  it('keeps custom semantic line class/style visible instead of replacing with default SVG curve while dragging', async () => {
    const rafCallbacks: FrameRequestCallback[] = []
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    let now = 1000
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => now)

    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
      props: {
        classes: { line: 'custom-line', knob: 'custom-knob' },
        styles: { line: { width: '3px' }, knob: { color: 'rgb(255, 255, 255)' } },
      },
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 300,
        height: 200,
        right: 300,
        bottom: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 150 }))
    now += 200
    window.dispatchEvent(pointer('pointermove', { clientX: 240 }))
    await nextTick()

    expect(root.classes()).toContain('is-dragging')
    expect(root.classes()).not.toContain('is-bent')
    expect(wrapper.find('.w-img-comparison-slider__curve').exists()).toBe(false)
    expect(wrapper.get('.w-img-comparison-slider__line').classes()).toContain('custom-line')
    expect((wrapper.get('.w-img-comparison-slider__line').element as HTMLElement).style.width).toBe(
      '3px',
    )

    window.dispatchEvent(pointer('pointerup', { clientX: 240 }))
    wrapper.unmount()
    rafSpy.mockRestore()
    cancelSpy.mockRestore()
    nowSpy.mockRestore()
  })

  it('glides to the edge after a quick flick gesture', async () => {
    const rafCallbacks: FrameRequestCallback[] = []
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    let now = 1000
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => now)

    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 300,
        height: 200,
        right: 300,
        bottom: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 150 }))
    now += 16
    // Fast rightward flick: +60px (+0.20 normalized) in 16ms -> v = 0.0125 > 0.0025
    window.dispatchEvent(pointer('pointermove', { clientX: 210 }))
    now += 8
    window.dispatchEvent(pointer('pointerup', { clientX: 210 }))

    let frameTime = 16
    for (let i = 0; i < 160 && rafCallbacks.length > 0; i += 1) {
      const cb = rafCallbacks.shift()!
      frameTime += 16
      cb(frameTime)
    }
    await nextTick()

    expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('100')
    expect(root.classes()).not.toContain('is-bent')

    wrapper.unmount()
    rafSpy.mockRestore()
    cancelSpy.mockRestore()
    nowSpy.mockRestore()
  })

  it('completes a flick-to-edge glide even when microtasks flush between animation frames', async () => {
    const rafCallbacks: FrameRequestCallback[] = []
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    let now = 1000
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => now)

    const wrapper = mount(ImageComparisonSlider, {
      attachTo: document.body,
    })
    const root = wrapper.get('.w-img-comparison-slider')
    const handle = wrapper.get('.w-img-comparison-slider__handle')
    ;(root.element as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 300,
        height: 200,
        right: 300,
        bottom: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    handle.element.dispatchEvent(pointer('pointerdown', { clientX: 150 }))
    now += 16
    window.dispatchEvent(pointer('pointermove', { clientX: 210 }))
    now += 8
    window.dispatchEvent(pointer('pointerup', { clientX: 210 }))

    let frameTime = 16
    for (let i = 0; i < 160 && rafCallbacks.length > 0; i += 1) {
      const cb = rafCallbacks.shift()!
      frameTime += 16
      cb(frameTime)
      await nextTick()
    }

    expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('100')
    expect(root.classes()).not.toContain('is-bent')

    wrapper.unmount()
    rafSpy.mockRestore()
    cancelSpy.mockRestore()
    nowSpy.mockRestore()
  })
})
