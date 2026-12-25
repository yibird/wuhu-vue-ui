import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import Lens from '../Lens.vue'

function mockBoundingRect(el: HTMLElement, rect: Partial<DOMRect> = {}) {
  const fullRect: DOMRect = {
    x: rect.left ?? 0,
    y: rect.top ?? 0,
    left: rect.left ?? 0,
    top: rect.top ?? 0,
    width: rect.width ?? 400,
    height: rect.height ?? 300,
    right: (rect.left ?? 0) + (rect.width ?? 400),
    bottom: (rect.top ?? 0) + (rect.height ?? 300),
    toJSON: () => ({}),
  }
  return vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(fullRect)
}

function dispatchPointer(
  el: HTMLElement,
  type: string,
  init: { clientX?: number; clientY?: number } = {},
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.clientX ?? 0,
    clientY: init.clientY ?? 0,
  })
  el.dispatchEvent(event)
}

describe('Lens', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders default slot content, inert zoom clone, and accessible region', () => {
    const wrapper = mount(Lens, {
      slots: {
        default: '<img src="/photo.jpg" alt="Sample photo" class="demo-img" />',
      },
    })

    const root = wrapper.get('.w-lens')
    expect(root.attributes('role')).toBe('region')
    expect(root.attributes('aria-label')).toBe('图片放大镜区域')
    expect(root.attributes('tabindex')).toBe('0')
    expect(root.classes()).not.toContain('is-active')

    const content = wrapper.get('.w-lens__content')
    expect(content.find('img.demo-img').exists()).toBe(true)

    const layer = wrapper.get('.w-lens__layer')
    expect(layer.attributes('aria-hidden')).toBe('true')
    expect(layer.attributes('inert')).toBeDefined()
    expect(layer.find('.w-lens__zoom img.demo-img').exists()).toBe(true)

    expect(wrapper.find('.w-lens__ring').exists()).toBe(true)

    wrapper.unmount()
  })

  it('supports custom #lens slot for high-resolution or alternate magnified content', () => {
    const wrapper = mount(Lens, {
      slots: {
        default: '<img src="/thumb.jpg" alt="Thumbnail" class="thumb-img" />',
        lens: '<img src="/full-hd.jpg" alt="" class="hd-img" />',
      },
    })

    expect(wrapper.get('.w-lens__content').find('.thumb-img').exists()).toBe(true)
    expect(wrapper.get('.w-lens__zoom').find('.hd-img').exists()).toBe(true)
    expect(wrapper.get('.w-lens__zoom').find('.thumb-img').exists()).toBe(false)

    wrapper.unmount()
  })

  it('activates on pointer enter, tracks clamped coordinates on move, and deactivates on leave', async () => {
    const wrapper = mount(Lens, {
      props: {
        zoomFactor: 2,
        lensSize: 200,
        duration: 0.25,
        lensColor: 'rgba(0, 0, 0, 0.9)',
      },
      slots: {
        default: '<img src="/photo.jpg" alt="Sample" />',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    mockBoundingRect(rootEl, { left: 50, top: 20, width: 400, height: 300 })

    dispatchPointer(rootEl, 'pointerenter', { clientX: 150, clientY: 120 })
    await nextTick()

    expect(wrapper.classes()).toContain('is-active')
    expect(wrapper.classes()).toContain('is-hovering')
    const layerEl = wrapper.get('.w-lens__layer').element as HTMLElement
    const ringEl = wrapper.get('.w-lens__ring').element as HTMLElement
    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('100px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('100px')
    expect(ringEl.style.getPropertyValue('--w-lens-x')).toBe('100px')
    expect(ringEl.style.getPropertyValue('--w-lens-y')).toBe('100px')
    expect(rootEl.style.getPropertyValue('--w-lens-x')).toBe('')
    expect(rootEl.style.getPropertyValue('--w-lens-y')).toBe('')
    expect(rootEl.style.getPropertyValue('--w-lens-size')).toBe('200px')
    expect(rootEl.style.getPropertyValue('--w-lens-zoom')).toBe('2')
    expect(rootEl.style.getPropertyValue('--w-lens-duration')).toBe('0.25s')
    expect(rootEl.style.getPropertyValue('--w-lens-mask-color')).toBe('rgba(0, 0, 0, 0.9)')
    expect(wrapper.emitted('enter')).toEqual([[{ x: 100, y: 100 }]])
    expect(wrapper.emitted('update:hovering')).toEqual([[true]])

    // Move beyond container edges to verify clamping
    dispatchPointer(rootEl, 'pointermove', { clientX: 900, clientY: -40 })
    await nextTick()

    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('400px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('0px')
    expect(wrapper.emitted('move')?.at(-1)).toEqual([{ x: 400, y: 0 }])
    expect(wrapper.emitted('update:position')?.at(-1)).toEqual([{ x: 400, y: 0 }])

    dispatchPointer(rootEl, 'pointerleave')
    await nextTick()

    expect(wrapper.classes()).not.toContain('is-active')
    expect(wrapper.classes()).not.toContain('is-hovering')
    expect(wrapper.emitted('leave')).toHaveLength(1)
    expect(wrapper.emitted('update:hovering')?.at(-1)).toEqual([false])

    wrapper.unmount()
  })

  it('shows lens at defaultPosition before hover, tracks pointer, and returns on leave', async () => {
    const wrapper = mount(Lens, {
      props: {
        defaultPosition: { x: 260, y: 150 },
      },
      slots: {
        default: '<img src="/photo.jpg" alt="Sample" />',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    mockBoundingRect(rootEl, { left: 0, top: 0, width: 500, height: 400 })

    const layerEl = wrapper.get('.w-lens__layer').element as HTMLElement
    expect(wrapper.classes()).toContain('is-active')
    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('260px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('150px')

    dispatchPointer(rootEl, 'pointerenter', { clientX: 80, clientY: 90 })
    await nextTick()

    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('80px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('90px')

    dispatchPointer(rootEl, 'pointerleave')
    await nextTick()

    expect(wrapper.classes()).toContain('is-active')
    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('260px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('150px')

    wrapper.unmount()
  })

  it('locks position and disables pointer/tab interaction in isStatic mode', async () => {
    const wrapper = mount(Lens, {
      props: {
        isStatic: true,
        position: { x: 180, y: 120 },
      },
      slots: {
        default: '<img src="/photo.jpg" alt="Sample" />',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    mockBoundingRect(rootEl, { left: 0, top: 0, width: 400, height: 300 })

    const layerEl = wrapper.get('.w-lens__layer').element as HTMLElement
    expect(wrapper.classes()).toContain('is-active')
    expect(wrapper.classes()).toContain('is-static')
    expect(wrapper.attributes('tabindex')).toBeUndefined()
    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('180px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('120px')

    dispatchPointer(rootEl, 'pointerenter', { clientX: 50, clientY: 50 })
    dispatchPointer(rootEl, 'pointermove', { clientX: 60, clientY: 70 })
    await nextTick()

    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('180px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('120px')
    expect(wrapper.emitted('enter')).toBeUndefined()

    await wrapper.setProps({ position: { x: 240, y: 210 } })
    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('240px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('210px')

    wrapper.unmount()
  })

  it('supports controlled hovering prop', async () => {
    const wrapper = mount(Lens, {
      props: {
        hovering: false,
      },
      slots: {
        default: '<img src="/photo.jpg" alt="Sample" />',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    mockBoundingRect(rootEl, { left: 0, top: 0, width: 400, height: 300 })

    expect(wrapper.classes()).not.toContain('is-active')

    dispatchPointer(rootEl, 'pointerenter', { clientX: 120, clientY: 140 })
    await nextTick()

    // Controlled false keeps visual state inactive and suppresses enter until parent updates prop
    expect(wrapper.emitted('update:hovering')).toEqual([[true]])
    expect(wrapper.classes()).not.toContain('is-active')
    expect(wrapper.emitted('enter')).toBeUndefined()

    // Subsequent pointermove while still inside should not spam update:hovering or enter
    dispatchPointer(rootEl, 'pointermove', { clientX: 160, clientY: 160 })
    await nextTick()
    expect(wrapper.emitted('update:hovering')).toEqual([[true]])
    expect(wrapper.emitted('enter')).toBeUndefined()

    await wrapper.setProps({ hovering: true })
    expect(wrapper.classes()).toContain('is-active')
    expect(wrapper.emitted('enter')).toHaveLength(1)

    wrapper.unmount()
  })

  it('supports keyboard activation, arrow navigation with Shift multiplier, Escape, and blur', async () => {
    const wrapper = mount(Lens, {
      props: {
        keyboardStep: 10,
      },
      slots: {
        default:
          '<img src="/photo.jpg" alt="Sample" /><button type="button" class="inner-btn">Action</button>',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    mockBoundingRect(rootEl, { left: 0, top: 0, width: 400, height: 300 })

    const layerEl = wrapper.get('.w-lens__layer').element as HTMLElement
    // Enter activates lens centered in container
    await wrapper.trigger('keydown', { key: 'Enter' })
    expect(wrapper.classes()).toContain('is-active')
    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('200px')
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('150px')

    // ArrowRight moves by keyboardStep
    await wrapper.trigger('keydown', { key: 'ArrowRight' })
    expect(layerEl.style.getPropertyValue('--w-lens-x')).toBe('210px')

    // Shift + ArrowUp moves by 4 * keyboardStep
    await wrapper.trigger('keydown', { key: 'ArrowUp', shiftKey: true })
    expect(layerEl.style.getPropertyValue('--w-lens-y')).toBe('110px')

    // Keydown originating on nested interactive control is ignored
    await wrapper.get('.inner-btn').trigger('keydown', { key: 'Escape' })
    expect(wrapper.classes()).toContain('is-active')

    // Escape on root dismisses lens
    await wrapper.trigger('keydown', { key: 'Escape' })
    expect(wrapper.classes()).not.toContain('is-active')

    // Space toggles back on, blur turns off
    await wrapper.trigger('keydown', { key: ' ' })
    expect(wrapper.classes()).toContain('is-active')
    await wrapper.trigger('blur')
    expect(wrapper.classes()).not.toContain('is-active')

    wrapper.unmount()
  })

  it('hides lens and cleans up state when disabled', async () => {
    const wrapper = mount(Lens, {
      props: {
        disabled: false,
      },
      slots: {
        default: '<img src="/photo.jpg" alt="Sample" />',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    mockBoundingRect(rootEl, { left: 0, top: 0, width: 400, height: 300 })

    dispatchPointer(rootEl, 'pointerenter', { clientX: 100, clientY: 100 })
    await nextTick()
    expect(wrapper.classes()).toContain('is-active')

    await wrapper.setProps({ disabled: true })

    expect(wrapper.classes()).toContain('is-disabled')
    expect(wrapper.classes()).not.toContain('is-active')
    expect(wrapper.attributes('tabindex')).toBeUndefined()
    expect(wrapper.find('.w-lens__layer').exists()).toBe(false)
    expect(wrapper.find('.w-lens__ring').exists()).toBe(false)
    expect(wrapper.emitted('leave')).toHaveLength(1)

    wrapper.unmount()
  })

  it('hides optical ring when showRing is false and applies semantic classes/styles', () => {
    const wrapper = mount(Lens, {
      props: {
        showRing: false,
        zoomFactor: Number.NaN,
        lensSize: -10,
        duration: -1,
        classes: {
          root: 'custom-root',
          content: 'custom-content',
          lens: 'custom-lens',
          zoom: 'custom-zoom',
        },
        styles: {
          content: { opacity: '0.9' },
          zoom: { filter: 'contrast(1.05)' },
        },
      },
      slots: {
        default: '<img src="/photo.jpg" alt="Sample" />',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    expect(wrapper.find('.w-lens__ring').exists()).toBe(false)
    expect(wrapper.classes()).toContain('custom-root')
    expect(wrapper.get('.w-lens__content').classes()).toContain('custom-content')
    expect(wrapper.get('.w-lens__layer').classes()).toContain('custom-lens')
    expect(wrapper.get('.w-lens__zoom').classes()).toContain('custom-zoom')
    expect((wrapper.get('.w-lens__content').element as HTMLElement).style.opacity).toBe('0.9')
    // Invalid numeric props fall back cleanly
    expect(rootEl.style.getPropertyValue('--w-lens-zoom')).toBe('1.3')
    expect(rootEl.style.getPropertyValue('--w-lens-size')).toBe('170px')
    expect(rootEl.style.getPropertyValue('--w-lens-duration')).toBe('0.15s')

    wrapper.unmount()
  })

  it('exposes imperative methods and cleans up listeners on unmount', async () => {
    const removeWindowListener = vi.spyOn(window, 'removeEventListener')
    const wrapper = mount(Lens, {
      slots: {
        default: '<img src="/photo.jpg" alt="Sample" />',
      },
    })

    const rootEl = wrapper.element as HTMLElement
    mockBoundingRect(rootEl, { left: 0, top: 0, width: 400, height: 300 })

    wrapper.vm.show({ x: 120, y: 80 })
    await nextTick()

    expect(wrapper.vm.isActive).toBe(true)
    expect(wrapper.vm.position).toEqual({ x: 120, y: 80 })

    wrapper.vm.setPosition({ x: 160, y: 140 })
    await nextTick()
    expect(wrapper.vm.position).toEqual({ x: 160, y: 140 })

    wrapper.vm.hide()
    await nextTick()
    expect(wrapper.vm.isActive).toBe(false)

    // Enter pointer so scroll/resize tracking is attached, then unmount
    dispatchPointer(rootEl, 'pointerenter', { clientX: 50, clientY: 50 })
    await nextTick()

    wrapper.unmount()

    expect(removeWindowListener).toHaveBeenCalledWith('scroll', expect.any(Function), true)
    expect(removeWindowListener).toHaveBeenCalledWith('resize', expect.any(Function))
  })
})
