import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref } from 'vue'
import TextAnimate from '../TextAnimate.vue'
import type { TextAnimateExpose, TextAnimatePreset } from '../types'

interface MockIntersectionObserverRecord {
  callback: IntersectionObserverCallback
  options?: IntersectionObserverInit
  observe: ReturnType<typeof vi.fn<(target: Element) => void>>
  unobserve: ReturnType<typeof vi.fn<(target: Element) => void>>
  disconnect: ReturnType<typeof vi.fn<() => void>>
  trigger: (isIntersecting: boolean) => void
}

function stubIntersectionObserver() {
  const instances: MockIntersectionObserverRecord[] = []

  class MockIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null = null
    readonly rootMargin: string = '0px'
    readonly thresholds: ReadonlyArray<number> = [0]
    private record: MockIntersectionObserverRecord

    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      const observe = vi.fn<(target: Element) => void>()
      const unobserve = vi.fn<(target: Element) => void>()
      const disconnect = vi.fn<() => void>()

      this.record = {
        callback,
        options,
        observe,
        unobserve,
        disconnect,
        trigger: (isIntersecting: boolean) => {
          callback(
            [{ isIntersecting } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          )
        },
      }
      instances.push(this.record)
    }

    observe(target: Element) {
      this.record.observe(target)
    }

    unobserve(target: Element) {
      this.record.unobserve(target)
    }

    disconnect() {
      this.record.disconnect()
    }

    takeRecords(): IntersectionObserverEntry[] {
      return []
    }
  }

  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
  return instances
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('TextAnimate', () => {
  it('renders default tag, preset, word segments and accessible screen-reader copy', () => {
    const wrapper = mount(TextAnimate, {
      props: { startOnView: false },
      slots: { default: 'Blur in by word' },
    })

    expect(wrapper.element.tagName).toBe('P')
    expect(wrapper.classes()).toContain('w-text-animate')
    expect(wrapper.classes()).toContain('w-text-animate--fade-in')
    expect(wrapper.classes()).toContain('w-text-animate--by-word')

    const srOnly = wrapper.get('.w-text-animate__sr-only')
    expect(srOnly.text()).toBe('Blur in by word')

    const visual = wrapper.get('.w-text-animate__visual')
    expect(visual.attributes('aria-hidden')).toBe('true')

    const segments = wrapper.findAll('.w-text-animate__segment')
    expect(segments.map((node) => node.text())).toEqual(['Blur', 'in', 'by', 'word'])
    expect(wrapper.findAll('.w-text-animate__space')).toHaveLength(3)

    wrapper.unmount()
  })

  it('prefers text prop over default slot and supports custom root tag', () => {
    const wrapper = mount(TextAnimate, {
      props: {
        as: 'h1',
        text: 'From prop',
        startOnView: false,
      },
      slots: { default: 'From slot' },
    })

    expect(wrapper.element.tagName).toBe('H1')
    expect(wrapper.get('.w-text-animate__sr-only').text()).toBe('From prop')
    expect(wrapper.findAll('.w-text-animate__segment').map((n) => n.text())).toEqual([
      'From',
      'prop',
    ])

    wrapper.unmount()
  })

  it('splits by text, character (grapheme-safe), and line (including <br>)', () => {
    const byText = mount(TextAnimate, {
      props: { text: 'Whole sentence here', by: 'text', startOnView: false },
    })
    expect(byText.findAll('.w-text-animate__segment')).toHaveLength(1)
    expect(byText.get('.w-text-animate__segment').classes()).toContain(
      'w-text-animate__segment--text',
    )
    byText.unmount()

    const byChar = mount(TextAnimate, {
      props: { text: 'Hi 芜湖 👋', by: 'character', startOnView: false },
    })
    expect(byChar.findAll('.w-text-animate__segment').map((n) => n.text())).toEqual([
      'H',
      'i',
      '芜',
      '湖',
      '👋',
    ])
    expect(byChar.findAll('.w-text-animate__space')).toHaveLength(2)
    byChar.unmount()

    const byLine = mount(TextAnimate, {
      props: { by: 'line', startOnView: false },
      slots: {
        default: () => ['First line', h('br'), 'Second line'],
      },
    })
    const lineSegments = byLine.findAll('.w-text-animate__segment')
    expect(lineSegments.map((n) => n.text())).toEqual(['First line', 'Second line'])
    expect(lineSegments[0].classes()).toContain('w-text-animate__segment--line')
    byLine.unmount()
  })

  it('maps all 10 animation presets to BEM modifier classes', () => {
    const presets: [TextAnimatePreset, string][] = [
      ['fadeIn', 'w-text-animate--fade-in'],
      ['blurIn', 'w-text-animate--blur-in'],
      ['blurInUp', 'w-text-animate--blur-in-up'],
      ['blurInDown', 'w-text-animate--blur-in-down'],
      ['slideUp', 'w-text-animate--slide-up'],
      ['slideDown', 'w-text-animate--slide-down'],
      ['slideLeft', 'w-text-animate--slide-left'],
      ['slideRight', 'w-text-animate--slide-right'],
      ['scaleUp', 'w-text-animate--scale-up'],
      ['scaleDown', 'w-text-animate--scale-down'],
    ]

    for (const [animation, expectedClass] of presets) {
      const wrapper = mount(TextAnimate, {
        props: { text: 'Hello', animation, startOnView: false },
      })
      expect(wrapper.classes()).toContain(expectedClass)
      wrapper.unmount()
    }
  })

  it('omits screen-reader copy and aria-hidden when accessible is false', () => {
    const wrapper = mount(TextAnimate, {
      props: { text: 'Plain text', accessible: false, startOnView: false },
    })

    expect(wrapper.find('.w-text-animate__sr-only').exists()).toBe(false)
    expect(wrapper.get('.w-text-animate__visual').attributes('aria-hidden')).toBeUndefined()
    wrapper.unmount()
  })

  it('computes stagger delays, segment duration, and custom easing CSS variables', () => {
    const autoStagger = mount(TextAnimate, {
      props: {
        text: 'One Two Three Four',
        by: 'word',
        delay: 0.2,
        duration: 0.4,
        easing: 'ease-out',
        startOnView: false,
      },
    })

    expect(
      (autoStagger.element as HTMLElement).style.getPropertyValue('--w-text-animate-duration'),
    ).toBe('300ms')
    expect(
      (autoStagger.element as HTMLElement).style.getPropertyValue('--w-text-animate-easing'),
    ).toBe('ease-out')
    const autoDelays = autoStagger
      .findAll('.w-text-animate__segment')
      .map((node) =>
        (node.element as HTMLElement).style.getPropertyValue('--w-text-animate-segment-delay'),
      )
    expect(autoDelays).toEqual(['200ms', '300ms', '400ms', '500ms'])
    autoStagger.unmount()

    const explicitStagger = mount(TextAnimate, {
      props: {
        text: 'A B C',
        by: 'word',
        delay: 0.1,
        duration: 0.5,
        stagger: 0.05,
        startOnView: false,
      },
    })
    expect(
      (explicitStagger.element as HTMLElement).style.getPropertyValue('--w-text-animate-duration'),
    ).toBe('500ms')
    const explicitDelays = explicitStagger
      .findAll('.w-text-animate__segment')
      .map((node) =>
        (node.element as HTMLElement).style.getPropertyValue('--w-text-animate-segment-delay'),
      )
    expect(explicitDelays).toEqual(['100ms', '150ms', '200ms'])
    explicitStagger.unmount()
  })

  it('waits for IntersectionObserver when startOnView is true and replays on re-entry when once is false', async () => {
    vi.useFakeTimers()
    const observers = stubIntersectionObserver()

    const wrapper = mount(TextAnimate, {
      props: {
        text: 'Scroll reveal',
        startOnView: true,
        once: false,
        duration: 0.3,
        rootMargin: '-20px',
        threshold: 0.25,
      },
    })
    await nextTick()

    expect(observers).toHaveLength(1)
    expect(observers[0].observe).toHaveBeenCalledWith(wrapper.element)
    expect(observers[0].options).toEqual({ rootMargin: '-20px', threshold: 0.25 })
    expect(wrapper.classes()).toContain('is-waiting')
    expect(wrapper.classes()).not.toContain('is-active')
    expect(wrapper.emitted('start')).toBeUndefined()

    observers[0].trigger(true)
    await nextTick()

    expect(wrapper.classes()).toContain('is-active')
    expect(wrapper.classes()).not.toContain('is-waiting')
    expect(wrapper.emitted('start')).toHaveLength(1)
    expect(wrapper.emitted('complete')).toBeUndefined()

    vi.advanceTimersByTime(500)
    await nextTick()
    expect(wrapper.emitted('complete')).toHaveLength(1)
    expect(wrapper.classes()).toContain('is-complete')

    // Leaving viewport resets when `once` is false
    observers[0].trigger(false)
    await nextTick()
    expect(wrapper.classes()).toContain('is-waiting')
    expect(wrapper.classes()).not.toContain('is-active')

    // Re-entering replays
    observers[0].trigger(true)
    await nextTick()
    expect(wrapper.classes()).toContain('is-active')
    expect(wrapper.emitted('start')).toHaveLength(2)

    wrapper.unmount()
    expect(observers[0].disconnect).toHaveBeenCalled()
  })

  it('disconnects observer after first entry when once is true', async () => {
    const observers = stubIntersectionObserver()

    const wrapper = mount(TextAnimate, {
      props: {
        text: 'Animate once',
        startOnView: true,
        once: true,
      },
    })

    observers[0].trigger(true)
    await nextTick()

    expect(wrapper.classes()).toContain('is-active')
    expect(observers[0].disconnect).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('activates immediately when IntersectionObserver is unavailable', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)

    const wrapper = mount(TextAnimate, {
      props: { text: 'Fallback reveal', startOnView: true },
    })
    await nextTick()

    expect(wrapper.classes()).toContain('is-active')
    expect(wrapper.emitted('start')).toHaveLength(1)
    wrapper.unmount()
  })

  it('supports replay() via expose and respects disabled state', async () => {
    vi.useFakeTimers()

    const wrapper = mount(TextAnimate, {
      props: { text: 'Replay me', startOnView: false, duration: 0.3 },
    })

    const vm = wrapper.vm as unknown as {
      replay: TextAnimateExpose['replay']
      isActive: boolean
      isComplete: boolean
    }
    expect(wrapper.emitted('start')).toHaveLength(1)

    vi.advanceTimersByTime(500)
    await nextTick()
    expect(vm.isComplete).toBe(true)

    vm.replay()
    await nextTick()
    expect(wrapper.emitted('start')).toHaveLength(2)
    expect(vm.isComplete).toBe(false)

    vi.advanceTimersByTime(500)
    await nextTick()
    expect(wrapper.emitted('complete')).toHaveLength(2)

    await wrapper.setProps({ disabled: true })
    expect(wrapper.classes()).toContain('is-disabled')
    vm.replay()
    await nextTick()
    expect(wrapper.emitted('start')).toHaveLength(2)

    wrapper.unmount()
  })

  it('completes immediately without waiting for timers when prefers-reduced-motion is enabled', () => {
    vi.useFakeTimers()
    const originalMatchMedia = window.matchMedia
    window.matchMedia = vi.fn((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }))

    const wrapper = mount(TextAnimate, {
      props: { text: 'Reduced motion', startOnView: false, duration: 1 },
    })

    expect(wrapper.emitted('start')).toHaveLength(1)
    expect(wrapper.emitted('complete')).toHaveLength(1)

    wrapper.unmount()
    window.matchMedia = originalMatchMedia
  })

  it('supports #segment scoped slot, segmentClass, segmentStyle, and reactive slot updates', async () => {
    const content = ref('Alpha Beta')
    const Host = defineComponent({
      components: { TextAnimate },
      setup() {
        return { content }
      },
      template: `
        <TextAnimate
          :start-on-view="false"
          segment-class="custom-seg"
          :segment-style="{ fontWeight: '700' }"
        >
          {{ content }}
          <template #segment="{ segment, index, total }">
            <em :data-idx="index" :data-total="total">{{ segment }}</em>
          </template>
        </TextAnimate>
      `,
    })

    const wrapper = mount(Host)
    const segs = wrapper.findAll('.w-text-animate__segment')
    expect(segs).toHaveLength(2)
    expect(segs[0].classes()).toContain('custom-seg')
    expect((segs[0].element as HTMLElement).style.fontWeight).toBe('700')
    expect(segs[0].get('em').attributes('data-idx')).toBe('0')
    expect(segs[0].get('em').attributes('data-total')).toBe('2')

    content.value = 'One Two Three'
    await nextTick()
    expect(wrapper.findAll('.w-text-animate__segment')).toHaveLength(3)

    wrapper.unmount()
  })

  it('clears pending completion timer on unmount', () => {
    vi.useFakeTimers()
    const wrapper = mount(TextAnimate, {
      props: { text: 'Cleanup check', startOnView: false, duration: 1 },
    })

    expect(wrapper.emitted('start')).toHaveLength(1)
    expect(wrapper.emitted('complete')).toBeUndefined()

    wrapper.unmount()
    vi.advanceTimersByTime(2000)

    expect(wrapper.emitted('complete')).toBeUndefined()
  })
})
