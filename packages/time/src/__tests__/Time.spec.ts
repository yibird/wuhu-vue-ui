import { mount } from '@vue/test-utils'
import { KeepAlive, defineComponent, h, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vite-plus/test'
import Time from '../Time.vue'

const base = new Date(2026, 9, 19, 12, 0, 0)

describe('Time', () => {
  it('always renders a semantic time element with datetime', () => {
    const wrapper = mount(Time, { props: { time: base } })

    expect(wrapper.element.tagName).toBe('TIME')
    expect(wrapper.attributes('datetime')).toBe(base.toISOString())
    wrapper.unmount()
  })

  it('refresh re-reads a now getter even when it already returned a valid date', async () => {
    let fakeNow = new Date(base.getTime())
    const wrapper = mount(Time, {
      props: {
        time: new Date(base.getTime() - 60_000),
        now: () => fakeNow,
      },
    })

    expect(wrapper.text()).toBe('1分钟前')

    fakeNow = new Date(base.getTime() + 60_000)
    expect(wrapper.text()).toBe('1分钟前')

    ;(wrapper.vm as unknown as { refresh: () => void }).refresh()
    await nextTick()

    expect(wrapper.text()).toBe('2分钟前')
    expect(wrapper.emitted('refresh')).toHaveLength(1)
    wrapper.unmount()
  })

  it('does not emit a duplicate refresh on initial KeepAlive mount', async () => {
    const active = ref(true)
    const refreshed: Date[] = []

    const Host = defineComponent({
      setup() {
        return () =>
          h(KeepAlive, null, {
            default: () =>
              active.value
                ? h(Time, {
                    time: base,
                    onRefresh: (value: Date) => refreshed.push(value),
                  })
                : h('div', 'inactive'),
          })
      },
    })

    const wrapper = mount(Host)
    await nextTick()
    expect(refreshed).toHaveLength(0)

    active.value = false
    await nextTick()
    active.value = true
    await nextTick()
    expect(refreshed).toHaveLength(1)

    wrapper.unmount()
  })
})
