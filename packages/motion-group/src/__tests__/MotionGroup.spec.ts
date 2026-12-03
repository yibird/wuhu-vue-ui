import { mount } from '@vue/test-utils'
import { TransitionGroup, h, nextTick, ref } from 'vue'
import { describe, expect, it, vi } from 'vite-plus/test'
import MotionGroup from '../MotionGroup.vue'

type ElementHook = (element: Element) => void

function parseAnimatedY(frame: Keyframe | undefined): number {
  const value = String(frame?.transform ?? frame?.translate ?? '')
  const match = value.match(/(-?\d+(?:\.\d+)?)px(?:,\s*0)?\)?$/)
  return match ? Number.parseFloat(match[1]!) : Number.NaN
}

function getHook(
  wrapper: ReturnType<typeof mount>,
  name: 'onBeforeEnter' | 'onBeforeLeave',
): ElementHook {
  const group = wrapper.findComponent(TransitionGroup)
  const hook = group.props(name) as ElementHook | undefined
  if (!hook) throw new Error(`Missing ${name} hook`)
  return hook
}

describe('MotionGroup', () => {
  it('renders the requested tag with preset classes', () => {
    const wrapper = mount(MotionGroup, {
      props: { animation: 'flip', tag: 'ul' },
      slots: {
        default: () => [h('li', { key: 'a' }, 'A')],
      },
      global: {
        stubs: { transition: false, 'transition-group': false },
      },
    })

    expect(wrapper.element.tagName).toBe('UL')
    expect(wrapper.classes()).toContain('w-motion-group')
    expect(wrapper.classes()).toContain('w-motion-group--flip')
    expect(wrapper.classes()).toContain('w-motion-group--vertical')
    expect(wrapper.classes()).toContain('w-motion-group--absolute-leave')
  })

  it('applies duration and direction', () => {
    const wrapper = mount(MotionGroup, {
      props: {
        animation: 'slide-left',
        direction: 'horizontal',
        duration: 320,
        moveDuration: 180,
      },
      slots: {
        default: () => [h('div', { key: 'a' }, 'A')],
      },
    })

    expect(wrapper.classes()).toContain('w-motion-group--horizontal')
    expect(wrapper.attributes('style')).toContain('--w-motion-duration: 320ms')
    expect(wrapper.attributes('style')).toContain('--w-motion-move-duration: 180ms')
  })

  it('supports the four directional slide presets', () => {
    for (const animation of ['slide-up', 'slide-down', 'slide-left', 'slide-right'] as const) {
      const wrapper = mount(MotionGroup, {
        props: { animation },
        slots: {
          default: () => [h('div', { key: 'a' }, 'A')],
        },
      })

      expect(wrapper.classes()).toContain(`w-motion-group--${animation}`)
      wrapper.unmount()
    }
  })

  it('follows the rendered list order when items move', async () => {
    const items = ref(['alpha', 'beta', 'gamma'])
    const wrapper = mount(MotionGroup, {
      props: { animation: 'bounce' },
      slots: {
        default: () => items.value.map((item) => h('div', { key: item }, item)),
      },
    })

    expect(wrapper.findAll('div').map((item) => item.text())).toEqual(['alpha', 'beta', 'gamma'])

    items.value = ['gamma', 'alpha', 'beta']
    await nextTick()

    expect(wrapper.findAll('div').map((item) => item.text())).toEqual(['gamma', 'alpha', 'beta'])
  })

  it('forwards class, style and arbitrary attributes to the wrapper', () => {
    const wrapper = mount(MotionGroup, {
      attrs: {
        class: 'card-grid',
        style: 'gap: 12px',
        'aria-label': 'Cards',
      },
      slots: {
        default: () => [h('div', { key: 'a' }, 'A')],
      },
    })

    expect(wrapper.classes()).toContain('card-grid')
    expect(wrapper.attributes('style')).toContain('gap: 12px')
    expect(wrapper.attributes('aria-label')).toBe('Cards')
  })

  it('marks disabled transitions while keeping the list rendered', () => {
    const wrapper = mount(MotionGroup, {
      props: { disabled: true, absoluteLeave: false },
      slots: {
        default: () => [h('div', { key: 'a' }, 'A')],
      },
    })

    expect(wrapper.classes()).toContain('w-motion-group--disabled')
    expect(wrapper.classes()).not.toContain('w-motion-group--absolute-leave')
    expect(wrapper.text()).toBe('A')
  })

  it('sets the move duration to zero while disabled so FLIP cannot run', async () => {
    const wrapper = mount(MotionGroup, {
      props: { disabled: true, duration: 320, moveDuration: 180 },
      slots: {
        default: () => [h('div', { key: 'a' }, 'A')],
      },
    })

    // TransitionGroup decides whether to run a move from the computed
    // transition duration, which reads this custom property.
    expect(wrapper.attributes('style')).toContain('--w-motion-move-duration: 0ms')
    expect(wrapper.classes()).toContain('w-motion-group--disabled')

    await wrapper.setProps({ disabled: false })

    expect(wrapper.attributes('style')).toContain('--w-motion-move-duration: 180ms')
    expect(wrapper.classes()).not.toContain('w-motion-group--disabled')
  })

  it('pins a leaving item to its measured position and size', () => {
    const wrapper = mount(MotionGroup, {
      props: { animation: 'fade' },
      slots: {
        default: () => [h('div', { key: 'a', class: 'item' }, 'A')],
      },
    })

    const root = wrapper.element as HTMLElement
    root.style.position = 'relative'
    root.style.border = '2px solid black'
    // Padding is part of the containing block's coordinate space: absolute
    // offsets are measured from the padding edge, so it must not be subtracted.
    root.style.padding = '10px'
    Object.defineProperty(root, 'scrollLeft', { configurable: true, value: 7 })
    Object.defineProperty(root, 'scrollTop', { configurable: true, value: 3 })

    const item = wrapper.get('.item').element as HTMLElement
    item.style.marginLeft = '5px'
    item.style.marginTop = '6px'

    root.getBoundingClientRect = () => ({ left: 20, top: 30, width: 400, height: 300 }) as DOMRect
    item.getBoundingClientRect = () => ({ left: 52, top: 62, width: 120, height: 48 }) as DOMRect

    getHook(wrapper, 'onBeforeLeave')(item)

    expect(item.style.position).toBe('absolute')
    // 52 - 20 (container) - 2 (border) + 7 (scroll) - 5 (margin)
    expect(item.style.left).toBe('32px')
    // 62 - 30 (container) - 2 (border) + 3 (scroll) - 6 (margin)
    expect(item.style.top).toBe('27px')
    expect(item.style.width).toBe('120px')
    expect(item.style.height).toBe('48px')
    expect(item.style.boxSizing).toBe('border-box')
  })

  it('restores inline styles when a leave is cancelled by a re-enter', () => {
    const wrapper = mount(MotionGroup, {
      props: { animation: 'fade' },
      slots: {
        default: () => [h('div', { key: 'a', class: 'item' }, 'A')],
      },
    })

    const root = wrapper.element as HTMLElement
    root.style.position = 'relative'
    const item = wrapper.get('.item').element as HTMLElement
    item.style.position = 'relative'

    root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect
    item.getBoundingClientRect = () => ({ left: 10, top: 20, width: 100, height: 40 }) as DOMRect

    getHook(wrapper, 'onBeforeLeave')(item)
    expect(item.style.position).toBe('absolute')

    getHook(wrapper, 'onBeforeEnter')(item)
    expect(item.style.position).toBe('relative')
    expect(item.style.left).toBe('')
    expect(item.style.top).toBe('')
    expect(item.style.width).toBe('')
    expect(item.style.height).toBe('')
    expect(item.style.boxSizing).toBe('')
  })

  it('does not pin items when absoluteLeave or transitions are disabled', () => {
    const wrapper = mount(MotionGroup, {
      props: { disabled: true },
      slots: {
        default: () => [h('div', { key: 'a', class: 'item' }, 'A')],
      },
    })

    const item = wrapper.get('.item').element as HTMLElement
    getHook(wrapper, 'onBeforeLeave')(item)

    expect(item.style.position).toBe('')
    expect(item.style.width).toBe('')

    const offWrapper = mount(MotionGroup, {
      props: { absoluteLeave: false },
      slots: {
        default: () => [h('div', { key: 'b', class: 'item' }, 'B')],
      },
    })
    const offItem = offWrapper.get('.item').element as HTMLElement
    getHook(offWrapper, 'onBeforeLeave')(offItem)

    expect(offItem.style.position).toBe('')
    expect(offItem.style.width).toBe('')
  })

  it('enables spring physics by default and allows opting out with spring=false', () => {
    const springWrapper = mount(MotionGroup, {
      props: { animation: 'slide-up', spring: 'bouncy' },
      slots: { default: () => [h('div', { key: 'a' }, 'A')] },
    })

    expect(springWrapper.classes()).toContain('w-motion-group--spring')
    expect(springWrapper.attributes('style')).toContain('--w-motion-spring-ease: linear(')
    expect(springWrapper.attributes('style')).toContain('--w-motion-spring-duration:')
    springWrapper.unmount()

    const cssWrapper = mount(MotionGroup, {
      props: { animation: 'slide-up', spring: false },
      slots: { default: () => [h('div', { key: 'a' }, 'A')] },
    })

    expect(cssWrapper.classes()).not.toContain('w-motion-group--spring')
    expect(cssWrapper.attributes('style')).not.toContain('--w-motion-spring-ease:')
    cssWrapper.unmount()
  })

  it('interrupts in-flight WAAPI springs smoothly while preserving position and velocity', async () => {
    const items = ref(['a', 'b'])
    const wrapper = mount(MotionGroup, {
      props: { spring: 'default' },
      slots: {
        default: () => items.value.map((id) => h('div', { key: id, class: `item-${id}` }, id)),
      },
      global: {
        stubs: { transition: false, 'transition-group': false },
      },
    })

    const root = wrapper.element as HTMLElement
    const itemA = wrapper.get('.item-a').element as HTMLElement
    const itemB = wrapper.get('.item-b').element as HTMLElement

    root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200 }) as DOMRect

    const rectByDomIndex = (el: HTMLElement) => () => {
      const idx = Array.from(root.children).indexOf(el)
      return { left: 0, top: idx * 100, width: 300, height: 80 } as DOMRect
    }
    itemA.getBoundingClientRect = rectByDomIndex(itemA)
    itemB.getBoundingClientRect = rectByDomIndex(itemB)

    const animationsA: {
      keyframes: Keyframe[]
      currentTime: number
      cancel: ReturnType<typeof vi.fn>
      onfinish: (() => void) | null
      oncancel: (() => void) | null
    }[] = []

    const attachMockAnimate = (el: HTMLElement, store?: typeof animationsA) => {
      el.animate = vi.fn((keyframes: Keyframe[] | PropertyIndexedKeyframes | null) => {
        const record = {
          keyframes: Array.isArray(keyframes) ? keyframes : [],
          currentTime: 0,
          cancel: vi.fn(),
          onfinish: null as (() => void) | null,
          oncancel: null as (() => void) | null,
        }
        store?.push(record)
        return record as unknown as Animation
      })
    }

    attachMockAnimate(itemA, animationsA)
    attachMockAnimate(itemB)

    // First reorder: A moves from index 0 (y=0) -> index 1 (y=100), so dy = -100
    items.value = ['b', 'a']
    await nextTick()

    expect(animationsA).toHaveLength(1)
    const firstAnim = animationsA[0]!
    expect(parseAnimatedY(firstAnim.keyframes[0])).toBe(-100)
    expect(parseAnimatedY(firstAnim.keyframes[firstAnim.keyframes.length - 1])).toBe(0)

    // Interrupt mid-flight at 60ms and reverse A back to index 0 (y=0)
    firstAnim.currentTime = 60
    items.value = ['a', 'b']
    await nextTick()

    expect(firstAnim.cancel).toHaveBeenCalledTimes(1)
    expect(animationsA).toHaveLength(2)

    const secondAnim = animationsA[1]!

    // A started at y=0, was heading to y=100, so at t=60ms its visual y is between 0 and 100
    const startY = parseAnimatedY(secondAnim.keyframes[0])
    const nextY = parseAnimatedY(secondAnim.keyframes[1])
    expect(startY).toBeGreaterThan(10)
    expect(startY).toBeLessThan(95)
    // Because A still had downward (+y) velocity when reversed, momentum carries it slightly further +y first!
    expect(nextY).toBeGreaterThan(startY)

    wrapper.unmount()
    expect(secondAnim.cancel).toHaveBeenCalledTimes(1)
  })
})
