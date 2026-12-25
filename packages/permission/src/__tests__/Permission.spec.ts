import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import Permission from '../Permission.vue'
import { vPermission } from '../directive'
import { PERMISSION_KEY, setPermissions, usePermission } from '../permissions'
import type { PermissionContext } from '../types'

const defaultSlot = {
  default: () => h('span', { class: 'allowed' }, '允许访问'),
  fallback: () => h('span', { class: 'denied' }, '无权访问'),
}

describe('Permission', () => {
  it('denies everything by default without a provider or explicit permissions', () => {
    const wrapper = mount(Permission, { props: { value: 'admin' }, slots: defaultSlot })

    expect(wrapper.find('.allowed').exists()).toBe(false)
    expect(wrapper.find('.denied').exists()).toBe(true)
    wrapper.unmount()
  })

  it('requires every value in all mode', () => {
    const all = mount(Permission, {
      props: { value: ['user:read', 'user:write'], permissions: ['user:read', 'user:write'] },
      slots: defaultSlot,
    })
    expect(all.find('.allowed').exists()).toBe(true)

    const partial = mount(Permission, {
      props: { value: ['user:read', 'user:write'], permissions: ['user:read'] },
      slots: defaultSlot,
    })
    expect(partial.find('.allowed').exists()).toBe(false)
    expect(partial.find('.denied').exists()).toBe(true)

    all.unmount()
    partial.unmount()
  })

  it('requires at least one value in any mode', () => {
    const wrapper = mount(Permission, {
      props: { value: ['user:read', 'order:read'], mode: 'any', permissions: ['order:read'] },
      slots: defaultSlot,
    })

    expect(wrapper.find('.allowed').exists()).toBe(true)

    const denied = mount(Permission, {
      props: { value: ['a', 'b'], mode: 'any', permissions: ['c'] },
      slots: defaultSlot,
    })
    expect(denied.find('.denied').exists()).toBe(true)
    wrapper.unmount()
    denied.unmount()
  })

  it('treats an empty required list as vacuous for all and no match for any', () => {
    const all = mount(Permission, {
      props: { value: [], permissions: [] },
      slots: defaultSlot,
    })
    expect(all.find('.allowed').exists()).toBe(true)

    const any = mount(Permission, {
      props: { value: [], mode: 'any', permissions: [] },
      slots: defaultSlot,
    })
    expect(any.find('.allowed').exists()).toBe(false)
    expect(any.find('.denied').exists()).toBe(true)

    all.unmount()
    any.unmount()
  })

  it('uses the injected context when no explicit permissions are given', () => {
    const wrapper = mount(Permission, {
      props: { value: ['read', 'write'] },
      slots: defaultSlot,
      global: {
        provide: {
          [PERMISSION_KEY]: {
            has: (value, mode = 'all') => {
              const values = Array.isArray(value) ? value : [value]
              const granted = new Set(['read'])
              return mode === 'any'
                ? values.some((item) => granted.has(item))
                : values.every((item) => granted.has(item))
            },
          } satisfies PermissionContext,
        },
      },
    })

    expect(wrapper.find('.denied').exists()).toBe(true)
    wrapper.unmount()
  })

  it('gives explicit permissions precedence over the injected context', () => {
    const wrapper = mount(Permission, {
      props: { value: 'admin', permissions: ['admin'] },
      slots: defaultSlot,
      global: {
        provide: {
          [PERMISSION_KEY]: { has: () => false } satisfies PermissionContext,
        },
      },
    })

    expect(wrapper.find('.allowed').exists()).toBe(true)
    wrapper.unmount()
  })

  it('works with setPermissions and updates reactively', async () => {
    const granted = ref(['user:read'])

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(granted)
          return () => h(Permission, { value: ['user:read', 'user:write'] }, defaultSlot)
        },
      }),
    )

    expect(wrapper.find('.denied').exists()).toBe(true)

    granted.value = ['user:read', 'user:write']
    await nextTick()

    expect(wrapper.find('.allowed').exists()).toBe(true)
    wrapper.unmount()
  })

  it('read the provided context through usePermission', () => {
    const granted = ref(new Set(['user:read']))
    let consumed: PermissionContext | undefined

    const Consumer = defineComponent({
      setup() {
        consumed = usePermission()
        return () => null
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(granted)
          return () => h(Consumer)
        },
      }),
    )

    expect(consumed?.has('user:read')).toBe(true)
    expect(consumed?.has('user:write')).toBe(false)
    expect(consumed?.has(['user:read', 'user:write'], 'any')).toBe(true)
    wrapper.unmount()
  })

  it('returns a deny-all context when used without a provider', () => {
    let consumed: PermissionContext | undefined

    mount(
      defineComponent({
        setup() {
          consumed = usePermission()
          return () => null
        },
      }),
    )

    expect(consumed?.has('anything')).toBe(false)
  })
})

describe('vPermission', () => {
  it('reacts to changes in the provided permission source', async () => {
    const granted = ref<string[]>([])

    const Child = defineComponent({
      setup() {
        return () =>
          withDirectives(h('div', { class: 'reactive-target' }, '内容'), [[vPermission, 'read']])
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(granted)
          return () => h(Child)
        },
      }),
    )

    const target = wrapper.get('.reactive-target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)

    granted.value = ['read']
    await nextTick()
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)

    granted.value = []
    await nextTick()
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)

    wrapper.unmount()
  })

  it('uses the latest directive value after the permission source changes', async () => {
    const granted = ref<string[]>(['a'])
    const required = ref<'a' | 'b'>('a')

    const Child = defineComponent({
      setup() {
        return () =>
          withDirectives(h('div', { class: 'latest-target' }, '内容'), [
            [vPermission, required.value],
          ])
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(granted)
          return () => h(Child)
        },
      }),
    )

    const target = wrapper.get('.latest-target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)

    required.value = 'b'
    await nextTick()
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)

    // The reactive effect created on mount must use the updated binding, not
    // the old 'a' value captured when the directive was mounted.
    granted.value = ['b']
    await nextTick()
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)

    wrapper.unmount()
  })

  it('hides denied elements and restores the original display when allowed', async () => {
    const allowed = ref(false)

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(['read'])
          return () =>
            withDirectives(h('div', { class: 'target', style: { display: 'flex' } }, '安全内容'), [
              [vPermission, allowed.value ? 'read' : 'write'],
            ])
        },
      }),
    )

    const target = wrapper.get('.target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)
    expect(target.style.display).toBe('flex')

    allowed.value = true
    await nextTick()

    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)
    expect(target.style.display).toBe('flex')
    wrapper.unmount()
  })

  it('supports the object value with a mode', () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(['read', 'write'])
          return () =>
            withDirectives(h('div', { class: 'target' }, '内容'), [
              [vPermission, { value: ['read', 'missing'], mode: 'any' }],
            ])
        },
      }),
    )

    const target = wrapper.get('.target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)
    wrapper.unmount()
  })

  it('hides elements without a provider', () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => withDirectives(h('div', { class: 'target' }, '内容'), [[vPermission, 'x']])
        },
      }),
    )

    const target = wrapper.get('.target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)
    wrapper.unmount()
  })

  it('removes the hidden attribute and leaves inline display untouched on unmount', () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions([])
          return () =>
            withDirectives(h('div', { class: 'target', style: { display: 'grid' } }, '内容'), [
              [vPermission, 'missing'],
            ])
        },
      }),
    )

    const target = wrapper.get('.target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)
    expect(target.style.display).toBe('grid')

    wrapper.unmount()

    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)
    expect(target.style.display).toBe('grid')
  })

  it('re-evaluates when a bound array is mutated in place while hidden', async () => {
    const required = ref(['missing'])
    const tick = ref(0)

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(['read'])
          return () =>
            withDirectives(h('div', { class: 'mutated-target', 'data-tick': tick.value }, '内容'), [
              [vPermission, required.value],
            ])
        },
      }),
    )

    const target = wrapper.get('.mutated-target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)

    required.value.splice(0, 1, 'read')
    tick.value += 1
    await nextTick()
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)

    wrapper.unmount()
  })

  it('reveals SSR-hidden elements when permission is subsequently granted', async () => {
    const granted = ref<string[]>([])
    const ssrProps = vPermission.getSSRProps?.(
      { value: 'admin', instance: null } as Parameters<
        NonNullable<typeof vPermission.getSSRProps>
      >[0],
      null as never,
    )
    expect(ssrProps).toEqual({ 'data-w-permission-hidden': '' })

    const Child = defineComponent({
      setup() {
        return () =>
          withDirectives(h('div', { class: 'ssr-target', ...ssrProps }, '内容'), [
            [vPermission, 'admin'],
          ])
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(granted)
          return () => h(Child)
        },
      }),
    )

    const target = wrapper.get('.ssr-target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)

    granted.value = ['admin']
    await nextTick()
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)

    wrapper.unmount()
  })

  it('preserves authored inline display untouched across SSR hide and restore', async () => {
    const granted = ref<string[]>([])
    const ssrProps = vPermission.getSSRProps?.(
      { value: 'admin', instance: null } as Parameters<
        NonNullable<typeof vPermission.getSSRProps>
      >[0],
      h('div', { style: 'color: red; display: inline-flex;' }),
    )
    expect(ssrProps).toEqual({ 'data-w-permission-hidden': '' })

    const Child = defineComponent({
      setup() {
        return () =>
          withDirectives(
            h(
              'div',
              { class: 'ssr-flex-target', style: 'display: inline-flex;', ...ssrProps },
              '内容',
            ),
            [[vPermission, 'admin']],
          )
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          setPermissions(granted)
          return () => h(Child)
        },
      }),
    )

    const target = wrapper.get('.ssr-flex-target').element as HTMLElement
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(true)
    expect(target.style.display).toBe('inline-flex')

    granted.value = ['admin']
    await nextTick()
    expect(target.hasAttribute('data-w-permission-hidden')).toBe(false)
    expect(target.style.display).toBe('inline-flex')

    wrapper.unmount()
  })
})
