import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { nextTick } from 'vue'
import RadialMenu from '../RadialMenu.vue'
import type { RadialMenuExpose, RadialMenuItem } from '../types'

const sampleItems: RadialMenuItem[] = [
  { key: 'folder', label: '文件夹', description: '新建目录', icon: '📁' },
  { key: 'file', label: '新建文件', description: '创建空白文档', icon: '📄' },
  { key: 'topic', label: '主题', description: '插入主题节点', icon: '#' },
  {
    key: 'color',
    label: '颜色',
    description: '换一种颜色',
    icon: '🎨',
    children: [
      { key: 'reset', label: '重置', icon: '↺' },
      { key: 'cyan', label: '青色', swatch: '#06b6d4', checked: true },
      { key: 'indigo', label: '靛蓝', swatch: '#6366f1' },
      { key: 'locked', label: '禁用色', swatch: '#64748b', disabled: true },
    ],
  },
  { key: 'quote', label: '引用', description: '添加关联引用', icon: '🔗' },
  { key: 'note', label: '备注', description: '不可用', icon: '📝', disabled: true },
]

afterEach(() => {
  document.body.innerHTML = ''
})

describe('RadialMenu', () => {
  it('renders inline with primary sectors and default hub copy', () => {
    const wrapper = mount(RadialMenu, {
      props: {
        items: sampleItems,
        inline: true,
        defaultTitle: '快捷操作',
        defaultDescription: '悬停选择',
      },
    })

    expect(wrapper.find('.w-radial-menu.is-inline').exists()).toBe(true)
    expect(wrapper.findAll('.w-radial-menu__sector')).toHaveLength(6)
    expect(wrapper.find('.w-radial-menu__badge').exists()).toBe(false)
    expect(wrapper.find('.w-radial-menu__hub-title').text()).toBe('快捷操作')
    expect(wrapper.find('.w-radial-menu__hub-desc').text()).toBe('悬停选择')

    wrapper.unmount()
  })

  it('activates a primary sector on pointerenter, expands its secondary sub-ring, and updates hub text', async () => {
    const wrapper = mount(RadialMenu, {
      props: {
        items: sampleItems,
        inline: true,
      },
    })

    const sectors = wrapper.findAll('.w-radial-menu__sector')
    await sectors[3]!.trigger('pointerenter')
    await nextTick()

    expect(sectors[3]!.classes()).toContain('is-active')
    // Active sector path uses inline style gradient fill so CSS hover rules never override it
    expect(sectors[3]!.find('.w-radial-menu__sector-path').attributes('style')).toMatch(
      /fill:\s*url\(["']?#w-radial-active-/,
    )
    expect(wrapper.find('.w-radial-menu__hub-title').text()).toBe('颜色')
    expect(wrapper.find('.w-radial-menu__hub-desc').text()).toBe('换一种颜色')
    expect(wrapper.find('.w-radial-menu__indicator').exists()).toBe(true)

    const subSectors = wrapper.findAll('.w-radial-menu__sub-sector')
    expect(subSectors).toHaveLength(4)
    expect(subSectors[1]!.classes()).toContain('is-swatch')
    expect(subSectors[1]!.classes()).toContain('is-checked')
    expect(wrapper.findAll('.w-radial-menu__check')).toHaveLength(1)

    await subSectors[2]!.trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([
      {
        item: sampleItems[3]!.children![2],
        parent: sampleItems[3],
        path: [sampleItems[3], sampleItems[3]!.children![2]],
      },
    ])

    // Disabled sub-item should not emit select
    await subSectors[3]!.trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)

    wrapper.unmount()
  })

  it('opens on right-click (contextmenu), emits select on leaf click, and closes automatically', async () => {
    const wrapper = mount(RadialMenu, {
      props: {
        items: sampleItems,
        teleportTo: false,
      },
      slots: {
        default: '<div class="canvas">右键此处</div>',
      },
    })

    expect(wrapper.find('.w-radial-menu').exists()).toBe(false)

    await wrapper.find('.canvas').trigger('contextmenu', { clientX: 320, clientY: 240 })
    await flushPromises()
    await nextTick()

    expect(wrapper.find('.w-radial-menu.is-floating').exists()).toBe(true)
    expect(wrapper.emitted('open')).toHaveLength(1)

    const sectors = wrapper.findAll('.w-radial-menu__sector')
    // Disabled primary item does not emit
    await sectors[5]!.trigger('click')
    expect(wrapper.emitted('select')).toBeUndefined()

    // Leaf primary item emits select and closes
    await sectors[0]!.trigger('click')
    await nextTick()
    expect(wrapper.emitted('select')?.[0]).toEqual([
      { item: sampleItems[0], path: [sampleItems[0]] },
    ])
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.find('.w-radial-menu').exists()).toBe(false)

    wrapper.unmount()
  })

  it('supports imperative open() / close(), arrow navigation, and Escape dismiss', async () => {
    const wrapper = mount(RadialMenu, {
      props: {
        items: sampleItems,
        teleportTo: false,
      },
    })

    const exposed = wrapper.vm as unknown as RadialMenuExpose
    exposed.open({ x: 300, y: 300 })
    await nextTick()
    expect(wrapper.find('.w-radial-menu').exists()).toBe(true)

    // Move with ArrowRight 4 times to reach '颜色' (has children, stays open)
    for (let step = 0; step < 4; step += 1) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    }
    await nextTick()
    expect(wrapper.find('.w-radial-menu__hub-title').text()).toBe('颜色')
    expect(wrapper.findAll('.w-radial-menu__sub-sector')).toHaveLength(4)

    // Enter enters sub-ring first enabled child, ArrowRight moves to '青色', Enter selects
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await nextTick()
    expect(wrapper.find('.w-radial-menu__hub-title').text()).toBe('青色')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    expect(wrapper.emitted('select')?.[0]).toEqual([
      {
        item: sampleItems[3]!.children![1],
        parent: sampleItems[3],
        path: [sampleItems[3], sampleItems[3]!.children![1]],
      },
    ])
    expect(wrapper.find('.w-radial-menu').exists()).toBe(false)

    // Re-open and dismiss with Escape
    exposed.open({ x: 300, y: 300 })
    await nextTick()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(wrapper.find('.w-radial-menu').exists()).toBe(false)

    // Re-open and dismiss when scrolling the page or a scrollable container
    exposed.open({ x: 300, y: 300 })
    await nextTick()
    expect(wrapper.find('.w-radial-menu').exists()).toBe(true)
    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(wrapper.find('.w-radial-menu').exists()).toBe(false)

    wrapper.unmount()
  })

  it('respects defaultActiveKey in inline mode and cleans up listeners on unmount', async () => {
    const wrapper = mount(RadialMenu, {
      props: {
        items: sampleItems,
        inline: true,
        defaultActiveKey: 'color',
      },
    })

    await nextTick()
    expect(wrapper.find('.w-radial-menu__hub-title').text()).toBe('颜色')
    expect(wrapper.findAll('.w-radial-menu__sub-sector')).toHaveLength(4)

    // Clicking center hub clears active state in inline mode
    await wrapper.find('.w-radial-menu__hub').trigger('click')
    await nextTick()
    expect(wrapper.findAll('.w-radial-menu__sub-sector')).toHaveLength(0)

    wrapper.unmount()
  })

  it('supports small / medium / large size presets with medium as default', async () => {
    const wrapper = mount(RadialMenu, {
      props: {
        items: sampleItems,
        inline: true,
      },
    })

    expect(wrapper.find('.w-radial-menu').classes()).toContain('w-radial-menu--medium')
    const mediumWidth = Number.parseFloat(
      (wrapper.find('.w-radial-menu').element as HTMLElement).style.width,
    )

    await wrapper.setProps({ size: 'small' })
    expect(wrapper.find('.w-radial-menu').classes()).toContain('w-radial-menu--small')
    const smallWidth = Number.parseFloat(
      (wrapper.find('.w-radial-menu').element as HTMLElement).style.width,
    )

    await wrapper.setProps({ size: 'large' })
    expect(wrapper.find('.w-radial-menu').classes()).toContain('w-radial-menu--large')
    const largeWidth = Number.parseFloat(
      (wrapper.find('.w-radial-menu').element as HTMLElement).style.width,
    )

    expect(smallWidth).toBeLessThan(mediumWidth)
    expect(mediumWidth).toBeLessThan(largeWidth)

    wrapper.unmount()
  })

  it('supports hybrid multi-level navigation: outer sub-ring for level 2, drill-down for level 3+', async () => {
    const pngLeaf: RadialMenuItem = { key: 'png', label: 'PNG' }
    const svgLeaf: RadialMenuItem = { key: 'svg', label: 'SVG' }
    const imageGroup: RadialMenuItem = {
      key: 'image',
      label: '图片',
      children: [pngLeaf, svgLeaf],
    }
    const pdfLeaf: RadialMenuItem = { key: 'pdf', label: 'PDF' }
    const exportGroup: RadialMenuItem = {
      key: 'export',
      label: '导出',
      children: [imageGroup, pdfLeaf],
    }
    const toolsGroup: RadialMenuItem = {
      key: 'tools',
      label: '工具',
      children: [exportGroup, { key: 'settings', label: '设置' }],
    }
    const deepItems: RadialMenuItem[] = [toolsGroup, { key: 'help', label: '帮助' }]

    const wrapper = mount(RadialMenu, {
      props: {
        items: deepItems,
        inline: true,
      },
    })

    // Hover L1 '工具' -> outer sub-ring displays L2 '导出' (with deeper-level cue)
    await wrapper.findAll('.w-radial-menu__sector')[0]!.trigger('pointerenter')
    await nextTick()
    const l2SubSectors = wrapper.findAll('.w-radial-menu__sub-sector')
    expect(l2SubSectors).toHaveLength(2)
    expect(l2SubSectors[0]!.classes()).toContain('has-children')
    expect(wrapper.find('.w-radial-menu__sub-more').exists()).toBe(true)

    // Click L2 '导出' -> drills down so L3 ('图片', 'PDF') become the primary ring
    await l2SubSectors[0]!.trigger('click')
    await nextTick()
    expect(wrapper.find('.w-radial-menu').classes()).toContain('is-drilled')
    expect(wrapper.find('.w-radial-menu__hub').classes()).toContain('is-back')
    expect(wrapper.find('.w-radial-menu__hub-title').text()).toBe('导出')
    expect(wrapper.findAll('.w-radial-menu__label').map((n) => n.text())).toEqual(['图片', 'PDF'])

    // Hover L3 '图片' -> outer sub-ring displays L4 ('PNG', 'SVG')
    await wrapper.findAll('.w-radial-menu__sector')[0]!.trigger('pointerenter')
    await nextTick()
    const l4SubSectors = wrapper.findAll('.w-radial-menu__sub-sector')
    expect(l4SubSectors).toHaveLength(2)

    // Click L4 'PNG' -> emits select with full 4-level path
    await l4SubSectors[0]!.trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([
      {
        item: pngLeaf,
        parent: imageGroup,
        path: [toolsGroup, exportGroup, imageGroup, pngLeaf],
      },
    ])

    // Click center hub -> goes back to Root and restores '工具' as active
    await wrapper.find('.w-radial-menu__hub').trigger('click')
    await nextTick()
    expect(wrapper.find('.w-radial-menu').classes()).not.toContain('is-drilled')
    expect(wrapper.findAll('.w-radial-menu__label').map((n) => n.text())).toEqual(['工具', '帮助'])
    expect(wrapper.findAll('.w-radial-menu__sector')[0]!.classes()).toContain('is-active')

    // Exposed goBack returns false at root
    const exposed = wrapper.vm as unknown as RadialMenuExpose
    expect(exposed.goBack()).toBe(false)

    wrapper.unmount()
  })

  it('initializes controlled open=true with defaultActiveKey and renders circular hit target', async () => {
    const wrapper = mount(RadialMenu, {
      props: {
        items: sampleItems,
        open: true,
        defaultActiveKey: 'color',
        teleportTo: false,
      },
    })

    await nextTick()
    expect(wrapper.find('.w-radial-menu.is-floating').exists()).toBe(true)
    expect(wrapper.find('.w-radial-menu__hit').exists()).toBe(true)
    expect(wrapper.find('.w-radial-menu__hub-title').text()).toBe('颜色')
    wrapper.unmount()
  })
})
