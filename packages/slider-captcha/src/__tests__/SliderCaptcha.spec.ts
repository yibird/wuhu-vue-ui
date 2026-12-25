import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import SliderCaptcha from '../slider-captcha.vue'

function createContext() {
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    closePath: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  } as unknown as CanvasRenderingContext2D
}

interface Exposed {
  offset: number
  target: { x: number; y: number }
  refresh: () => void
  reset: () => void
  verify: () => boolean
}

async function mountCaptcha(props: Record<string, unknown> = {}) {
  const wrapper = mount(SliderCaptcha, { props })
  await nextTick()
  await nextTick()
  return wrapper
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(createContext())
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('SliderCaptcha', () => {
  it('renders the captcha canvases and slider', async () => {
    const wrapper = await mountCaptcha()
    const exposed = wrapper.vm as unknown as Exposed

    expect(wrapper.findAll('canvas')).toHaveLength(2)
    expect(wrapper.find('[role="slider"]').exists()).toBe(true)
    expect(wrapper.get('.w-slider-captcha__tip').text()).toBe('向右拖动滑块完成拼图')
    expect(exposed.offset).toBe(0)
    expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('0')
    expect(wrapper.get('.w-slider-captcha').attributes('style')).toContain(
      '--w-slider-captcha-handle-size: 44px',
    )

    wrapper.unmount()
  })

  it('emits success when the slider offset matches the target', async () => {
    const wrapper = await mountCaptcha({ tolerance: 9999 })
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('success')).toHaveLength(1)
    expect(wrapper.emitted('success')?.[0]?.[0]).toMatchObject({
      offset: 0,
      attempts: 1,
    })
    expect(wrapper.classes()).toContain('is-success')
    expect(
      wrapper.find('.w-slider-captcha__icon--success .w-slider-captcha__icon-path').exists(),
    ).toBe(true)
    expect(wrapper.get('.w-slider-captcha__tip-text').text()).toBe('验证通过')
    expect((slider.element as HTMLElement).style.transform).toBe('translate3d(276px, 0, 0)')
    expect(wrapper.get('.w-slider-captcha__fill').attributes('style')).toContain(
      `scaleX(${298 / 320})`,
    )
    // The ARIA value follows the handle's visual position after success.
    expect(slider.attributes('aria-valuenow')).toBe('276')
    expect((wrapper.vm as unknown as Exposed).offset).toBe(0)
    wrapper.unmount()
  })

  it('emits fail when the offset is outside the tolerance', async () => {
    const wrapper = await mountCaptcha({ tolerance: 0, refreshOnFail: false })
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('fail')).toHaveLength(1)
    expect(wrapper.classes()).toContain('is-error')
    expect(
      wrapper.findAll('.w-slider-captcha__icon--error .w-slider-captcha__icon-path'),
    ).toHaveLength(2)
    expect(wrapper.get('.w-slider-captcha__tip').text()).toBe('验证失败，请重试')
    wrapper.unmount()
  })

  it('supports keyboard navigation and Home / End', async () => {
    const wrapper = await mountCaptcha()
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'ArrowRight' })
    expect(slider.attributes('aria-valuenow')).toBe('2')

    await slider.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(slider.attributes('aria-valuenow')).toBe('12')

    await slider.trigger('keydown', { key: 'Home' })
    expect(slider.attributes('aria-valuenow')).toBe('0')

    await slider.trigger('keydown', { key: 'End' })
    expect(slider.attributes('aria-valuenow')).toBe('276')
    wrapper.unmount()
  })

  it('drags the handle with pointer events', async () => {
    const wrapper = await mountCaptcha({ tolerance: 9999 })
    const slider = wrapper.get('[role="slider"]')

    slider.element.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 10 }),
    )
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 90 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await nextTick()

    expect(slider.attributes('aria-valuenow')).toBe('276')
    expect(wrapper.emitted('success')).toHaveLength(1)
    wrapper.unmount()
  })

  it('reverts the handle without verifying when the gesture is cancelled', async () => {
    const wrapper = await mountCaptcha({ tolerance: 9999 })
    const slider = wrapper.get('[role="slider"]')

    slider.element.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 10 }),
    )
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 90 }))
    await nextTick()
    expect(Number(slider.attributes('aria-valuenow'))).toBeGreaterThan(0)

    window.dispatchEvent(new MouseEvent('pointercancel'))
    await nextTick()

    expect(slider.attributes('aria-valuenow')).toBe('0')
    expect(wrapper.emitted('success')).toBeUndefined()
    expect(wrapper.emitted('fail')).toBeUndefined()
    wrapper.unmount()
  })

  it('stops an active drag when disabled', async () => {
    const wrapper = await mountCaptcha({ tolerance: 9999 })
    const slider = wrapper.get('[role="slider"]')

    slider.element.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 10 }),
    )
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 50 }))
    await nextTick()
    expect(Number(slider.attributes('aria-valuenow'))).toBeGreaterThan(0)

    await wrapper.setProps({ disabled: true })
    expect(slider.attributes('aria-valuenow')).toBe('0')

    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 200 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await nextTick()

    expect(slider.attributes('aria-valuenow')).toBe('0')
    expect(wrapper.emitted('success')).toBeUndefined()
    expect(wrapper.emitted('fail')).toBeUndefined()
    wrapper.unmount()
  })

  it('does not interact when disabled', async () => {
    const wrapper = await mountCaptcha({ disabled: true })
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('success')).toBeUndefined()
    expect(slider.attributes('tabindex')).toBe('-1')
    expect(slider.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('resets failed state and offset when disabled mid-reset', async () => {
    const wrapper = await mountCaptcha({ tolerance: 0, refreshOnFail: false })
    const slider = wrapper.get('[role="slider"]')

    await slider.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    await slider.trigger('keydown', { key: 'Enter' })
    expect(wrapper.classes()).toContain('is-error')
    expect(slider.attributes('aria-valuenow')).toBe('10')
    expect(slider.attributes('aria-valuetext')).toBe('验证失败，请重试')

    await wrapper.setProps({ disabled: true })
    expect(wrapper.classes()).not.toContain('is-error')
    expect(slider.attributes('aria-valuenow')).toBe('0')
    expect(slider.attributes('aria-valuetext')).toBeUndefined()
    wrapper.unmount()
  })

  it('ignores non-primary mouse button pointerdown events', async () => {
    const wrapper = await mountCaptcha({ tolerance: 9999 })
    const slider = wrapper.get('[role="slider"]')

    const event = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: 10,
    })
    Object.defineProperty(event, 'pointerType', { value: 'mouse' })
    slider.element.dispatchEvent(event)
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 90 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await nextTick()

    expect(slider.attributes('aria-valuenow')).toBe('0')
    expect(wrapper.emitted('success')).toBeUndefined()
    wrapper.unmount()
  })

  it('applies semantic classes and styles to internal parts', async () => {
    const wrapper = await mountCaptcha({
      classes: {
        root: 'root-part',
        image: 'image-part',
        canvas: 'canvas-part',
        piece: 'piece-part',
        refresh: 'refresh-part',
        slider: 'slider-part',
        fill: 'fill-part',
        tip: 'tip-part',
        handle: 'handle-part',
        live: 'live-part',
      },
      styles: {
        root: { color: 'rgb(1, 2, 3)' },
        image: { opacity: '0.9' },
        slider: { gap: '4px' },
        tip: { color: 'rgb(4, 5, 6)' },
      },
    })

    expect(wrapper.classes()).toContain('root-part')
    expect(wrapper.get('.w-slider-captcha__image').classes()).toContain('image-part')
    expect(wrapper.get('.w-slider-captcha__canvas').classes()).toContain('canvas-part')
    expect(wrapper.get('.w-slider-captcha__piece').classes()).toContain('piece-part')
    expect(wrapper.get('.w-slider-captcha__refresh').classes()).toContain('refresh-part')
    expect(wrapper.get('.w-slider-captcha__slider').classes()).toContain('slider-part')
    expect(wrapper.get('.w-slider-captcha__fill').classes()).toContain('fill-part')
    expect(wrapper.get('.w-slider-captcha__tip').classes()).toContain('tip-part')
    expect(wrapper.get('.w-slider-captcha__handle').classes()).toContain('handle-part')
    expect(wrapper.get('.w-slider-captcha__live').classes()).toContain('live-part')

    expect((wrapper.get('.w-slider-captcha').element as HTMLElement).style.color).toBe(
      'rgb(1, 2, 3)',
    )
    expect((wrapper.get('.w-slider-captcha__image').element as HTMLElement).style.opacity).toBe(
      '0.9',
    )
    expect((wrapper.get('.w-slider-captcha__slider').element as HTMLElement).style.gap).toBe('4px')
    expect((wrapper.get('.w-slider-captcha__tip').element as HTMLElement).style.color).toBe(
      'rgb(4, 5, 6)',
    )
    wrapper.unmount()
  })

  it('switches background images on refresh when src is a list', async () => {
    const loaded: string[] = []

    class MockImage {
      naturalWidth = 120
      naturalHeight = 60
      crossOrigin = ''
      private listeners: Record<string, () => void> = {}

      addEventListener(type: string, handler: () => void) {
        this.listeners[type] = handler
      }

      set src(value: string) {
        loaded.push(value)
        this.listeners.load?.()
      }
    }

    vi.stubGlobal('Image', MockImage)

    const wrapper = mount(SliderCaptcha, {
      props: { src: ['/a.png', '/b.png', '/c.png'] },
    })
    await nextTick()
    await nextTick()

    expect(loaded).toHaveLength(1)
    const first = loaded[0]

    ;(wrapper.vm as unknown as Exposed).refresh()
    await nextTick()
    await nextTick()

    expect(loaded).toHaveLength(2)
    expect(loaded[1]).not.toBe(first)
    expect(['/a.png', '/b.png', '/c.png']).toContain(loaded[1])

    wrapper.unmount()
  })

  it('exposes refresh and reset methods', async () => {
    const wrapper = await mountCaptcha()
    const exposed = wrapper.vm as unknown as Exposed

    await wrapper.get('[role="slider"]').trigger('keydown', { key: 'ArrowRight' })
    expect(exposed.offset).toBe(2)

    exposed.refresh()
    await nextTick()
    expect(wrapper.emitted('refresh')).toHaveLength(1)
    expect(exposed.offset).toBe(0)

    exposed.reset()
    expect(exposed.offset).toBe(0)
    wrapper.unmount()
  })

  it('supports image-less slider mode where dragging to the right edge passes', async () => {
    const wrapper = await mountCaptcha({ mode: 'slider', refreshOnFail: false })
    const slider = wrapper.get('[role="slider"]')

    expect(wrapper.classes()).toContain('is-slider-only')
    expect(wrapper.find('.w-slider-captcha__image').exists()).toBe(false)
    expect(wrapper.findAll('canvas')).toHaveLength(0)
    expect(wrapper.get('.w-slider-captcha__tip').text()).toBe('向右拖动滑块完成验证')
    expect(wrapper.attributes('aria-label')).toBe('滑块验证')
    expect((wrapper.vm as unknown as Exposed).target).toEqual({ x: 276, y: 0 })

    // Releasing halfway fails validation.
    slider.element.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 0 }),
    )
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 120 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await nextTick()

    expect(wrapper.emitted('fail')).toHaveLength(1)
    expect(wrapper.classes()).toContain('is-error')

    // Reset and drag all the way to the right edge to pass.
    ;(wrapper.vm as unknown as Exposed).reset()
    await nextTick()

    slider.element.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 0 }),
    )
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 300 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await nextTick()

    expect(wrapper.emitted('success')).toHaveLength(1)
    expect(wrapper.classes()).toContain('is-success')
    expect(slider.attributes('aria-valuenow')).toBe('276')

    wrapper.unmount()
  })

  it('handles switching dynamically between puzzle and slider modes', async () => {
    const wrapper = await mountCaptcha({ mode: 'puzzle' })
    expect(wrapper.findAll('canvas')).toHaveLength(2)

    await wrapper.setProps({ mode: 'slider' })
    await nextTick()
    expect(wrapper.findAll('canvas')).toHaveLength(0)
    expect((wrapper.vm as unknown as Exposed).target).toEqual({ x: 276, y: 0 })

    await wrapper.setProps({ mode: 'puzzle' })
    await nextTick()
    await nextTick()
    expect(wrapper.findAll('canvas')).toHaveLength(2)

    wrapper.unmount()
  })
})
