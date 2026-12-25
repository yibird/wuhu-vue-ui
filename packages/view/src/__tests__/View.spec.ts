import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { h } from 'vue'
import { View, ViewContent, ViewFooter, ViewHeader, ViewSider } from '../../index'
import { isZeroCssSize } from '../context'

describe('View', () => {
  it('renders a full-size flex root with gap', () => {
    const wrapper = mount(View, {
      props: { gap: 12, direction: 'horizontal' },
      slots: { default: () => h('span', { class: 'content' }, 'content') },
    })

    const root = wrapper.element as HTMLElement
    expect(root.className).toContain('w-view')
    expect(root.className).toContain('w-view-full')
    expect(root.style.display).toBe('flex')
    expect(root.style.flexDirection).toBe('row')
    expect(root.style.gap).toBe('12px')
    expect(wrapper.get('.content').text()).toBe('content')
    wrapper.unmount()
  })

  it('is a flex container even without gap', () => {
    const horizontal = mount(View, { props: { direction: 'horizontal' } })
    const horizontalRoot = horizontal.element as HTMLElement
    expect(horizontalRoot.style.display).toBe('flex')
    expect(horizontalRoot.style.flexDirection).toBe('row')
    expect(horizontalRoot.style.gap).toBe('0px')
    horizontal.unmount()

    const vertical = mount(View)
    const verticalRoot = vertical.element as HTMLElement
    expect(verticalRoot.style.display).toBe('flex')
    expect(verticalRoot.style.flexDirection).toBe('column')
    vertical.unmount()
  })

  it('can disable full-size mode', () => {
    const wrapper = mount(View, {
      props: { full: false },
    })

    expect((wrapper.element as HTMLElement).className).not.toContain('w-view-full')
    wrapper.unmount()
  })

  it('exposes compound subcomponents', () => {
    expect(View.Header).toBe(ViewHeader)
    expect(View.Content).toBe(ViewContent)
    expect(View.Sider).toBe(ViewSider)
    expect(View.Footer).toBe(ViewFooter)
  })

  it('renders content and footer slots', () => {
    const wrapper = mount({
      components: { View, ViewContent, ViewFooter },
      template: `
        <View>
          <ViewContent><span class="body">Body</span></ViewContent>
          <ViewFooter><span class="foot">Footer</span></ViewFooter>
        </View>
      `,
    })

    expect(wrapper.get('.w-view-content').find('.body').text()).toBe('Body')
    expect(wrapper.get('.w-view-footer').find('.foot').text()).toBe('Footer')
    wrapper.unmount()
  })

  it('collapses the header and emits state updates', async () => {
    const wrapper = mount(ViewHeader, {
      props: { collapsible: true },
      slots: { default: () => h('span', 'Header') },
    })

    const header = wrapper.element as HTMLElement
    const trigger = wrapper.get('.w-view-header__trigger-button')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('.w-view-header__trigger-icon svg').exists()).toBe(true)

    await trigger.trigger('click')

    expect(wrapper.emitted('collapse')?.[0]).toEqual([true])
    expect(wrapper.emitted('update:collapsed')?.[0]).toEqual([true])
    expect(header.className).toContain('w-view-header-collapsed')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('supports a custom header trigger slot', () => {
    const wrapper = mount(ViewHeader, {
      props: { collapsible: true },
      slots: {
        trigger: () => h('button', { 'data-custom-trigger': '' }, 'toggle'),
      },
    })

    const custom = wrapper.find('[data-custom-trigger]')
    expect(custom.exists()).toBe(true)
    expect(wrapper.find('.w-view-header__trigger-button').exists()).toBe(false)
    wrapper.unmount()
  })

  it('collapses the sider and applies width styles', async () => {
    const wrapper = mount(ViewSider, {
      props: {
        collapsible: true,
        width: 260,
        collapsedWidth: 48,
      },
      slots: { default: () => h('span', 'Sider') },
    })

    const sider = wrapper.element as HTMLElement
    expect(sider.style.width).toBe('260px')
    expect(sider.style.flexBasis).toBe('260px')

    await wrapper.get('.w-view-sider__trigger-button').trigger('click')

    expect(wrapper.emitted('collapse')?.[0]).toEqual([true])
    expect(sider.style.width).toBe('48px')
    expect(sider.className).toContain('w-view-sider-collapsed')
    expect(sider.className).not.toContain('w-view-sider-collapsed-zero')
    const content = wrapper.get('.w-view-sider__content')
    expect(content.attributes('aria-hidden')).toBe('false')
    expect(content.attributes('inert')).toBeUndefined()
    wrapper.unmount()

    const zero = mount(ViewSider, {
      props: { collapsible: true, collapsed: true, collapsedWidth: 0 },
      slots: { default: () => h('span', 'Sider') },
    })
    expect(zero.classes()).toContain('w-view-sider-collapsed-zero')
    expect(zero.get('.w-view-sider__content').attributes('aria-hidden')).toBe('true')
    expect(zero.get('.w-view-sider__content').attributes('inert')).toBeDefined()
    zero.unmount()
  })

  it('applies semantic classes and styles to the root', () => {
    const view = mount(View, {
      props: {
        classes: { root: 'semantic-root' },
        styles: { root: { padding: '4px' } },
      },
    })
    expect((view.element as HTMLElement).classList.contains('semantic-root')).toBe(true)
    expect((view.element as HTMLElement).style.padding).toBe('4px')
    view.unmount()

    const header = mount(ViewHeader, {
      props: {
        collapsible: true,
        classes: {
          root: 'header-root',
          body: 'header-body',
          content: 'header-content',
          trigger: 'header-trigger',
          triggerButton: 'header-button',
          triggerIcon: 'header-icon',
        },
        styles: { content: { padding: '8px' } },
      },
    })
    expect(header.classes()).toContain('header-root')
    expect(header.get('.w-view-header__body').classes()).toContain('header-body')
    expect(header.get('.w-view-header__content').classes()).toContain('header-content')
    expect(header.get('.w-view-header__trigger').classes()).toContain('header-trigger')
    expect(header.get('.w-view-header__trigger-button').classes()).toContain('header-button')
    expect(header.get('.w-view-header__trigger-icon').classes()).toContain('header-icon')
    expect(header.get('.w-view-header__content').attributes('style')).toContain('padding: 8px')
    header.unmount()

    const sider = mount(ViewSider, {
      props: {
        collapsible: true,
        classes: {
          root: 'sider-root',
          body: 'sider-body',
          content: 'sider-content',
          trigger: 'sider-trigger',
          triggerButton: 'sider-button',
          triggerIcon: 'sider-icon',
        },
        styles: { content: { width: '120px' } },
      },
    })
    expect(sider.classes()).toContain('sider-root')
    expect(sider.get('.w-view-sider__body').classes()).toContain('sider-body')
    expect(sider.get('.w-view-sider__content').classes()).toContain('sider-content')
    expect(sider.get('.w-view-sider__trigger').classes()).toContain('sider-trigger')
    expect(sider.get('.w-view-sider__trigger-button').classes()).toContain('sider-button')
    expect(sider.get('.w-view-sider__trigger-icon').classes()).toContain('sider-icon')
    expect((sider.get('.w-view-sider__content').element as HTMLElement).style.width).toBe('120px')
    sider.unmount()
  })

  it('forwards class/style to the header root', () => {
    const wrapper = mount(ViewHeader, {
      attrs: {
        class: 'consumer-header',
        style: 'color: rgb(1, 2, 3)',
        'data-consumer': 'yes',
      },
    })

    const root = wrapper.element as HTMLElement
    expect(root.classList.contains('consumer-header')).toBe(true)
    expect(root.style.color).toBe('rgb(1, 2, 3)')
    expect(root.dataset.consumer).toBe('yes')
    expect(wrapper.get('.w-view-header__content').classes()).not.toContain('consumer-header')
    wrapper.unmount()
  })

  it('forwards class/style to the sider root', () => {
    const wrapper = mount(ViewSider, {
      attrs: {
        class: 'consumer-sider',
        style: 'color: rgb(1, 2, 3)',
        'data-consumer': 'yes',
      },
    })

    const root = wrapper.element as HTMLElement
    expect(root.classList.contains('consumer-sider')).toBe(true)
    expect(root.style.color).toBe('rgb(1, 2, 3)')
    expect(root.dataset.consumer).toBe('yes')
    expect(wrapper.get('.w-view-sider__body').classes()).not.toContain('consumer-sider')
    wrapper.unmount()
  })

  it('normalizes numeric string gap and only offsets gap when collapsedWidth is zero', async () => {
    const zeroWrapper = mount({
      components: { View, ViewSider, ViewContent },
      template: `
        <View direction="horizontal" gap="12">
          <ViewSider collapsible :width="180" :collapsed-width="0">Sider</ViewSider>
          <ViewContent>Body</ViewContent>
        </View>
      `,
    })

    expect((zeroWrapper.element as HTMLElement).style.gap).toBe('12px')
    const zeroSider = zeroWrapper.get('.w-view-sider').element as HTMLElement
    await zeroWrapper.get('.w-view-sider__trigger-button').trigger('click')
    expect(zeroSider.style.marginInlineEnd).toMatch(/calc\(-1\s*\*\s*12px\)|calc\(-12px\)/)
    zeroWrapper.unmount()

    const keepWidthWrapper = mount({
      components: { View, ViewSider, ViewContent },
      template: `
        <View direction="horizontal" :gap="12">
          <ViewSider collapsible :width="180" :collapsed-width="48">Sider</ViewSider>
          <ViewContent>Body</ViewContent>
        </View>
      `,
    })

    const keepSider = keepWidthWrapper.get('.w-view-sider').element as HTMLElement
    await keepWidthWrapper.get('.w-view-sider__trigger-button').trigger('click')
    expect(keepSider.style.marginInlineEnd).toBe('')
    keepWidthWrapper.unmount()
  })

  it('offsets the gap below a collapsed header and leaves margins alone otherwise', async () => {
    const wrapper = mount({
      components: { View, ViewHeader, ViewContent },
      template: `
        <View :gap="10">
          <ViewHeader collapsible>Header</ViewHeader>
          <ViewContent>Body</ViewContent>
        </View>
      `,
    })

    const header = wrapper.get('.w-view-header').element as HTMLElement
    const icon = wrapper.get('.w-view-trigger-icon')
    expect(header.style.marginBlockEnd).toBe('')
    expect(icon.classes()).toContain('w-view-trigger-icon--vertical')
    expect(icon.classes()).not.toContain('is-collapsed')

    await wrapper.get('.w-view-header__trigger-button').trigger('click')
    expect(header.style.marginBlockEnd).toMatch(/calc\(-1\s*\*\s*10px\)|calc\(-10px\)/)
    expect(icon.classes()).toContain('is-collapsed')
    wrapper.unmount()
  })

  it('does not mount tooltip when hovering header or sider triggers', async () => {
    const wrapper = mount({
      components: { View, ViewHeader, ViewSider },
      template: `
        <View>
          <ViewHeader collapsible>Header</ViewHeader>
          <ViewSider collapsible>Sider</ViewSider>
        </View>
      `,
    })

    await wrapper.get('.w-view-header__trigger-button').trigger('mouseenter')
    await wrapper.get('.w-view-sider__trigger-button').trigger('mouseenter')
    expect(document.querySelector('.w-tooltip')).toBeNull()
    wrapper.unmount()
  })

  it('normalizes CSS sizes in isZeroCssSize', () => {
    expect(isZeroCssSize(0)).toBe(true)
    expect(isZeroCssSize('0')).toBe(true)
    expect(isZeroCssSize('0px')).toBe(true)
    expect(isZeroCssSize('0%')).toBe(true)
    expect(isZeroCssSize('')).toBe(true)
    expect(isZeroCssSize('   ')).toBe(true)
    expect(isZeroCssSize(Number.NaN)).toBe(true)
    expect(isZeroCssSize(48)).toBe(false)
    expect(isZeroCssSize('48px')).toBe(false)
    expect(isZeroCssSize('.5rem')).toBe(false)
  })
})
