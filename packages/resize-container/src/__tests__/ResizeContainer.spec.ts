import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import ResizeContainer from '../ResizeContainer.vue'

let callback: ResizeObserverCallback | undefined
let instance: MockResizeObserver | undefined

class MockResizeObserver {
  disconnect = vi.fn()
  observe = vi.fn()
  unobserve = vi.fn()

  constructor(cb: ResizeObserverCallback) {
    callback = cb
    // oxlint-disable-next-line typescript/no-this-alias
    instance = this
  }
}

function createEntry(overrides: Partial<ResizeObserverEntry> = {}) {
  return {
    contentRect: new DOMRectReadOnly(0, 0, 100, 50),
    borderBoxSize: [{ inlineSize: 120, blockSize: 70 }],
    contentBoxSize: [{ inlineSize: 100, blockSize: 50 }],
    devicePixelContentBoxSize: [{ inlineSize: 240, blockSize: 140 }],
    ...overrides,
  } as unknown as ResizeObserverEntry
}

beforeEach(() => {
  callback = undefined
  instance = undefined
  vi.stubGlobal('ResizeObserver', MockResizeObserver)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ResizeContainer', () => {
  it('reports dimensions for the configured box', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { box: 'border-box', immediate: false },
      slots: { default: '<div>content</div>' },
    })

    callback?.([createEntry()], instance as unknown as ResizeObserver)
    await wrapper.vm.$nextTick()

    const event = wrapper.emitted('resize')?.[0]?.[0] as
      | { width: number; height: number }
      | undefined
    expect(event?.width).toBe(120)
    expect(event?.height).toBe(70)
    expect(instance?.observe).toHaveBeenCalledWith(wrapper.element, { box: 'border-box' })
    wrapper.unmount()
  })

  it('reports content-box dimensions by default', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { immediate: false },
    })

    callback?.([createEntry()], instance as unknown as ResizeObserver)
    await wrapper.vm.$nextTick()

    const event = wrapper.emitted('resize')?.[0]?.[0] as
      | { width: number; height: number }
      | undefined
    expect(event?.width).toBe(100)
    expect(event?.height).toBe(50)
    wrapper.unmount()
  })

  it('disconnects the observer on unmount', () => {
    const wrapper = mount(ResizeContainer)
    wrapper.unmount()
    expect(instance?.disconnect).toHaveBeenCalled()
  })

  it('preserves runtime inline styles across re-renders and applies declared style changes', async () => {
    const style = reactive<Record<string, string>>({
      width: '200px',
      height: '100px',
      resize: 'both',
      overflow: 'auto',
    })

    const Host = defineComponent({
      setup() {
        return () => h(ResizeContainer, { style, immediate: false })
      },
    })

    const wrapper = mount(Host)
    await nextTick()
    const element = wrapper.get('.w-resize-container').element as HTMLElement
    expect(element.style.width).toBe('200px')

    // Simulate the browser writing new inline dimensions while the user drags
    // the native resize handle.
    element.style.width = '320px'
    element.style.height = '180px'

    callback?.(
      [createEntry({ contentRect: new DOMRectReadOnly(0, 0, 320, 180) })],
      instance as unknown as ResizeObserver,
    )
    await nextTick()

    expect(wrapper.findComponent(ResizeContainer).emitted('resize')).toHaveLength(1)
    expect(element.style.width).toBe('320px')
    expect(element.style.height).toBe('180px')

    // Explicit parent style updates still apply, without touching declarations
    // that did not change.
    style.width = '260px'
    await nextTick()

    expect(element.style.width).toBe('260px')
    expect(element.style.height).toBe('180px')

    wrapper.unmount()
  })

  it('parses string styles with quoted semicolons and removes stale declarations', async () => {
    const style = ref('width: 200px; font-family: "A;B", sans-serif')
    const Host = defineComponent({
      setup() {
        return () => h(ResizeContainer, { style: style.value, immediate: false })
      },
    })

    const wrapper = mount(Host)
    await nextTick()
    await nextTick()
    const element = wrapper.get('.w-resize-container').element as HTMLElement
    expect(element.style.width).toBe('200px')
    expect(element.style.fontFamily).toContain('A;B')

    style.value = 'height: 60px'
    await nextTick()
    await nextTick()

    expect(element.style.width).toBe('')
    expect(element.style.fontFamily).toBe('')
    expect(element.style.height).toBe('60px')

    wrapper.unmount()
  })

  it('normalizes vendor-prefixed style keys', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { immediate: false },
      attrs: { style: { WebkitTransform: 'translateX(2px)' } },
    })
    await nextTick()

    const element = wrapper.element as HTMLElement
    expect(element.style.getPropertyValue('-webkit-transform')).toBe('translateX(2px)')
    wrapper.unmount()
  })

  it('keeps numeric CSS custom properties unitless', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { immediate: false },
      attrs: { style: { '--w-ratio': 2 } },
    })
    await nextTick()
    await nextTick()

    const element = wrapper.element as HTMLElement
    expect(element.style.getPropertyValue('--w-ratio')).toBe('2')
    wrapper.unmount()
  })

  it('renders a div root element', () => {
    const wrapper = mount(ResizeContainer, { props: { immediate: false } })

    expect(wrapper.element.tagName).toBe('DIV')
    expect(instance?.observe).toHaveBeenCalledWith(wrapper.element, { box: 'content-box' })
    wrapper.unmount()
  })

  it('getSize() returns the current size and reports once per call', async () => {
    const wrapper = mount(ResizeContainer, { props: { box: 'border-box', immediate: false } })

    callback?.([createEntry()], instance as unknown as ResizeObserver)
    await nextTick()
    expect(wrapper.emitted('resize')).toHaveLength(1)

    // Observer callbacks keep deduplicating identical sizes.
    callback?.([createEntry()], instance as unknown as ResizeObserver)
    await nextTick()
    expect(wrapper.emitted('resize')).toHaveLength(1)

    const element = wrapper.element as HTMLElement
    element.getBoundingClientRect = () =>
      ({
        width: 150,
        height: 90,
        top: 0,
        left: 0,
        right: 150,
        bottom: 90,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    const vm = wrapper.vm as unknown as {
      getSize: () => { width: number; height: number; entry: ResizeObserverEntry | null }
    }

    const measured = vm.getSize()
    expect(measured).toMatchObject({ width: 150, height: 90 })
    expect(wrapper.emitted('resize')).toHaveLength(2)
    expect(wrapper.emitted('resize')?.[1]?.[0]).toMatchObject({ width: 150, height: 90 })

    // The returned entry is the same payload as the emitted event, not the
    // stale observer record.
    const emitted = wrapper.emitted('resize')?.[1]?.[0] as { entry: unknown }
    expect(measured.entry).toBeNull()
    expect(measured.entry).toBe(emitted.entry)

    // An explicit getSize() reports even when the size is unchanged.
    expect(vm.getSize()).toMatchObject({ width: 150, height: 90 })
    expect(wrapper.emitted('resize')).toHaveLength(3)

    wrapper.unmount()
  })

  it('computes content-box contentRect for border-box fallback measurements', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { box: 'border-box', immediate: false },
      attrs: { style: 'padding: 10px 20px; border: 5px solid transparent' },
    })
    const element = wrapper.element as HTMLElement
    element.getBoundingClientRect = () =>
      ({
        width: 200,
        height: 100,
        top: 0,
        left: 0,
        right: 200,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    const vm = wrapper.vm as unknown as { getSize: () => void }
    vm.getSize()
    await nextTick()

    const payload = wrapper.emitted('resize')?.[0]?.[0] as {
      width: number
      height: number
      contentRect: DOMRectReadOnly
    }
    expect(payload.width).toBe(200)
    expect(payload.height).toBe(100)
    expect(payload.contentRect.width).toBe(150)
    expect(payload.contentRect.height).toBe(70)
    wrapper.unmount()
  })

  it('only treats trailing !important as a CSS priority marker', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { immediate: false },
      attrs: { style: { '--w-note': '!important note', width: '120px !important' } },
    })
    await nextTick()

    const element = wrapper.element as HTMLElement
    expect(element.style.getPropertyValue('--w-note')).toBe('!important note')
    expect(element.style.getPropertyPriority('--w-note')).toBe('')
    expect(element.style.getPropertyValue('width')).toBe('120px')
    expect(element.style.getPropertyPriority('width')).toBe('important')
    wrapper.unmount()
  })

  it('respects immediate toggled to false before box changes', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { immediate: true, box: 'content-box' },
    })
    await nextTick()
    expect(wrapper.emitted('resize')).toHaveLength(1)

    await wrapper.setProps({ immediate: false })
    await wrapper.setProps({ box: 'border-box' })
    await nextTick()

    expect(wrapper.emitted('resize')).toHaveLength(1)
    wrapper.unmount()
  })

  it('keeps imperative inline styles written synchronously after mount', async () => {
    const wrapper = mount(ResizeContainer, {
      props: { immediate: false },
      attrs: { style: { width: '200px' } },
    })
    const element = wrapper.element as HTMLElement
    element.style.height = '123px'
    await nextTick()
    await nextTick()

    expect(element.style.width).toBe('200px')
    expect(element.style.height).toBe('123px')
    wrapper.unmount()
  })
})
