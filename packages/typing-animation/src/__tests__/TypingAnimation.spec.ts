import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import TypingAnimation from '../TypingAnimation.vue'
import type {
  TypingAnimationExpose,
  TypingAnimationProps,
  TypingAnimationSlotProps,
} from '../types'

interface MockObserverRecord {
  callback: IntersectionObserverCallback
  observe: (target: Element) => void
  unobserve: (target: Element) => void
  disconnect: () => void
  trigger: (isIntersecting: boolean) => void
}

function stubIntersectionObserver() {
  const records: MockObserverRecord[] = []

  class IntersectionObserverMock implements IntersectionObserver {
    readonly root = null
    readonly rootMargin = '0px'
    readonly thresholds = [0]
    private readonly record: MockObserverRecord

    constructor(callback: IntersectionObserverCallback) {
      this.record = {
        callback,
        observe: vi.fn<(target: Element) => void>(),
        unobserve: vi.fn<(target: Element) => void>(),
        disconnect: vi.fn<() => void>(),
        trigger: (isIntersecting: boolean) => {
          callback([{ isIntersecting } as IntersectionObserverEntry], this)
        },
      }
      records.push(this.record)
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

  vi.stubGlobal('IntersectionObserver', IntersectionObserverMock)
  return records
}

function stubReducedMotion(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn((query: string): MediaQueryList => {
      const isReduced = query === '(prefers-reduced-motion: reduce)' && matches
      return {
        matches: isReduced,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      } as unknown as MediaQueryList
    }),
  })
}

function mountTyping(props: Partial<TypingAnimationProps> = {}) {
  return mount(TypingAnimation, {
    props: {
      startOnView: false,
      ...props,
    },
  })
}

describe('TypingAnimation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    stubReducedMotion(false)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    stubReducedMotion(false)
  })

  it('types a single string character by character and emits lifecycle events', async () => {
    const wrapper = mountTyping({ text: 'Hi!', duration: 100 })
    await nextTick()

    expect(wrapper.find('.w-typing-animation__text').text()).toBe('')
    expect(wrapper.emitted('start')).toHaveLength(1)

    vi.advanceTimersByTime(100)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('H')

    vi.advanceTimersByTime(100)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('Hi')

    vi.advanceTimersByTime(100)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('Hi!')
    expect(wrapper.classes()).toContain('is-complete')
    expect(wrapper.emitted('word-complete')).toEqual([[{ word: 'Hi!', index: 0 }]])
    expect(wrapper.emitted('complete')).toHaveLength(1)

    wrapper.unmount()
  })

  it('extracts plain text from default slot when text and words are omitted', async () => {
    const wrapper = mount(TypingAnimation, {
      props: { startOnView: false, duration: 50 },
      slots: { default: () => 'Hello' },
    })
    await nextTick()

    vi.advanceTimersByTime(250)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('Hello')
    wrapper.unmount()
  })

  it('supports scoped default slot rendering when text or words is provided', async () => {
    const wrapper = mount(TypingAnimation, {
      props: { text: 'Vue', startOnView: false, duration: 50 },
      slots: {
        default: ({ displayText, phase }: TypingAnimationSlotProps) =>
          h('strong', { 'data-phase': phase }, displayText),
      },
    })
    await nextTick()

    vi.advanceTimersByTime(150)
    await nextTick()

    const strong = wrapper.get('strong')
    expect(strong.text()).toBe('Vue')
    expect(strong.attributes('data-phase')).toBe('complete')
    wrapper.unmount()
  })

  it('cycles through multiple words with pause and delete speeds', async () => {
    const wrapper = mountTyping({
      words: ['Go', 'Vue'],
      typeSpeed: 100,
      deleteSpeed: 40,
      pauseDelay: 500,
      loop: false,
    })
    await nextTick()

    // Type "Go" (2 * 100ms)
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('Go')
    expect(wrapper.classes()).toContain('is-pausing')

    // Pause 500ms -> transitions to deleting
    vi.advanceTimersByTime(500)
    await nextTick()
    expect(wrapper.classes()).toContain('is-deleting')

    // Delete "Go" (2 * 40ms) -> switches to "Vue"
    vi.advanceTimersByTime(80)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('')
    expect(wrapper.emitted('word-change')).toEqual([[{ word: 'Vue', index: 1 }]])

    // Type "Vue" (3 * 100ms) -> completes
    vi.advanceTimersByTime(300)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('Vue')
    expect(wrapper.classes()).toContain('is-complete')
    expect(wrapper.emitted('complete')).toHaveLength(1)

    wrapper.unmount()
  })

  it('loops continuously when loop is enabled', async () => {
    const wrapper = mountTyping({
      words: ['A', 'B'],
      typeSpeed: 50,
      deleteSpeed: 25,
      pauseDelay: 100,
      loop: true,
    })
    await nextTick()

    // Type A (50), pause (100), delete A (25) -> switch to B
    vi.advanceTimersByTime(175)
    await nextTick()
    expect(wrapper.emitted('word-change')?.[0]).toEqual([{ word: 'B', index: 1 }])

    // Type B (50), pause (100), delete B (25) -> wrap back to A
    vi.advanceTimersByTime(175)
    await nextTick()
    expect(wrapper.emitted('word-change')?.[1]).toEqual([{ word: 'A', index: 0 }])
    expect(wrapper.emitted('complete')).toBeUndefined()

    // First char of A appears again
    vi.advanceTimersByTime(50)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('A')

    wrapper.unmount()
  })

  it('respects initial delay before starting', async () => {
    const wrapper = mountTyping({ text: 'Hi', delay: 300, duration: 100 })
    await nextTick()

    vi.advanceTimersByTime(299)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('')
    expect(wrapper.emitted('start')).toBeUndefined()

    vi.advanceTimersByTime(1)
    await nextTick()
    expect(wrapper.emitted('start')).toHaveLength(1)
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('H')

    vi.advanceTimersByTime(100)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('Hi')

    wrapper.unmount()
  })

  it('handles emoji and multi-codepoint grapheme clusters without splitting', async () => {
    const wrapper = mountTyping({ text: 'A👋🏽', duration: 50 })
    await nextTick()

    vi.advanceTimersByTime(50)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('A')

    vi.advanceTimersByTime(50)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('A👋🏽')
    expect(wrapper.classes()).toContain('is-complete')

    wrapper.unmount()
  })

  it('supports cursor styles, blinking toggle, hideCursorOnComplete, and custom cursor slot', async () => {
    const line = mountTyping({ text: 'A', cursorStyle: 'line', blinkCursor: true })
    expect(line.find('.w-typing-animation__cursor').classes()).toContain(
      'w-typing-animation__cursor--line',
    )
    expect(line.find('.w-typing-animation__cursor').classes()).toContain('is-blinking')
    line.unmount()

    const block = mountTyping({ text: 'A', cursorStyle: 'block', blinkCursor: false })
    expect(block.find('.w-typing-animation__cursor').classes()).toContain(
      'w-typing-animation__cursor--block',
    )
    expect(block.find('.w-typing-animation__cursor').classes()).not.toContain('is-blinking')
    block.unmount()

    const underscore = mountTyping({
      text: 'A',
      cursorStyle: 'underscore',
      hideCursorOnComplete: true,
      duration: 50,
    })
    expect(underscore.find('.w-typing-animation__cursor').classes()).toContain(
      'w-typing-animation__cursor--underscore',
    )
    vi.advanceTimersByTime(50)
    await nextTick()
    expect(underscore.find('.w-typing-animation__cursor').exists()).toBe(false)
    underscore.unmount()

    const hidden = mountTyping({ text: 'A', showCursor: false })
    expect(hidden.find('.w-typing-animation__cursor').exists()).toBe(false)
    hidden.unmount()

    const custom = mount(TypingAnimation, {
      props: { text: 'A', startOnView: false },
      slots: { cursor: () => h('em', '▍') },
    })
    expect(custom.find('.w-typing-animation__cursor').classes()).toContain(
      'w-typing-animation__cursor--custom',
    )
    expect(custom.find('.w-typing-animation__cursor em').text()).toBe('▍')
    custom.unmount()
  })

  it('renders custom root tag and semantic classes/styles', () => {
    const wrapper = mountTyping({
      as: 'h1',
      text: 'Title',
      classes: {
        root: 'custom-root',
        text: 'custom-text',
        cursor: 'custom-cursor',
      },
      styles: {
        root: { letterSpacing: '0.02em' },
        text: { fontWeight: '700' },
        cursor: { opacity: '0.8' },
      },
    })

    expect(wrapper.element.tagName).toBe('H1')
    expect(wrapper.classes()).toContain('custom-root')
    expect(wrapper.find('.w-typing-animation__text').classes()).toContain('custom-text')
    expect(wrapper.find('.w-typing-animation__cursor').classes()).toContain('custom-cursor')
    expect((wrapper.element as HTMLElement).style.letterSpacing).toBe('0.02em')
    wrapper.unmount()
  })

  it('defers animation until viewport intersection when startOnView is true', async () => {
    const observers = stubIntersectionObserver()

    const wrapper = mount(TypingAnimation, {
      props: { text: 'View', duration: 50, startOnView: true },
    })
    await nextTick()

    expect(observers).toHaveLength(1)
    expect(observers[0]!.observe).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(200)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('')

    observers[0]!.trigger(true)
    await nextTick()
    expect(observers[0]!.disconnect).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(200)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('View')

    wrapper.unmount()
  })

  it('supports pause, resume, and restart via exposed controls and paused prop', async () => {
    const wrapper = mountTyping({ text: 'ABCD', duration: 100 })
    const vm = wrapper.vm as unknown as TypingAnimationExpose
    await nextTick()

    vi.advanceTimersByTime(200)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('AB')

    vm.pause()
    await nextTick()
    expect(wrapper.classes()).toContain('is-paused')

    vi.advanceTimersByTime(500)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('AB')

    vm.resume()
    await nextTick()
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('ABCD')

    vm.restart()
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('')
    vi.advanceTimersByTime(100)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('A')

    await wrapper.setProps({ paused: true })
    vi.advanceTimersByTime(400)
    await nextTick()
    expect(wrapper.find('.w-typing-animation__text').text()).toBe('A')

    wrapper.unmount()
  })

  it('renders static text without animation when prefers-reduced-motion is enabled', async () => {
    stubReducedMotion(true)

    const single = mountTyping({ words: ['Design', 'Deploy'], loop: false })
    await nextTick()
    expect(single.find('.w-typing-animation__text').text()).toBe('Deploy')
    expect(single.find('.w-typing-animation__cursor').classes()).not.toContain('is-blinking')
    single.unmount()

    const looping = mountTyping({ words: ['Design', 'Deploy'], loop: true })
    await nextTick()
    expect(looping.find('.w-typing-animation__text').text()).toBe('Design')
    looping.unmount()
  })

  it('cleans up pending timers and observers on unmount', async () => {
    const observers = stubIntersectionObserver()
    const wrapper = mount(TypingAnimation, {
      props: { text: 'Cleanup', duration: 50, startOnView: true },
    })
    await nextTick()

    wrapper.unmount()
    expect(observers[0]!.disconnect).toHaveBeenCalledTimes(1)

    const active = mountTyping({ text: 'Cleanup', duration: 50 })
    await nextTick()
    active.unmount()

    expect(() => vi.advanceTimersByTime(500)).not.toThrow()
  })
})
