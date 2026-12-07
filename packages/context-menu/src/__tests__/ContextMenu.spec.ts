import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import ContextMenu from '../ContextMenu.vue'
import type {
  ContextMenuExpose,
  ContextMenuItem,
  ContextMenuProps,
  ContextMenuSelectDetails,
} from '../types'

const wrappers: VueWrapper[] = []
const extraElements: HTMLElement[] = []

const items: ContextMenuItem[] = [
  {
    key: 'rename',
    label: '重命名',
    icon: h('span', '✎'),
    suffix: h('kbd', 'F2'),
  },
  { key: 'duplicate', label: '创建副本' },
  { key: 'archive', label: '归档', disabled: true },
  { type: 'divider' },
  { key: 'delete', label: '删除', danger: true },
]

function mountMenu(props: Record<string, unknown> = {}) {
  const wrapper = mount(ContextMenu, {
    props: { items, ...props } as ContextMenuProps,
    attachTo: document.body,
  })
  wrappers.push(wrapper)
  return wrapper
}

function menuVm(wrapper: VueWrapper) {
  return wrapper.vm as unknown as ContextMenuExpose
}

function contextEvent(x = 40, y = 60) {
  return new MouseEvent('contextmenu', {
    clientX: x,
    clientY: y,
    bubbles: true,
    cancelable: true,
  })
}

async function openMenu(wrapper: VueWrapper, x = 40, y = 60) {
  const event = contextEvent(x, y)
  const opened = menuVm(wrapper).open(event)
  await nextTick()
  await nextTick()
  return { event, opened }
}

function getMenu() {
  return document.querySelector<HTMLElement>('.w-context-menu')
}

function getItems() {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('.w-context-menu__item'))
}

function getActiveItem() {
  return document.querySelector<HTMLElement>('.w-context-menu__item.is-active')
}

function press(target: EventTarget, key: string) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true }),
  )
}

function createTrigger() {
  const trigger = document.createElement('button')
  trigger.textContent = 'trigger'
  document.body.append(trigger)
  extraElements.push(trigger)
  return trigger
}

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  extraElements.splice(0).forEach((element) => element.remove())
  document.body.innerHTML = ''
})

describe('ContextMenu', () => {
  it('anchors keyboard-invoked menus to the trigger instead of the viewport corner', async () => {
    const wrapper = mountMenu()
    const trigger = createTrigger()
    trigger.getBoundingClientRect = () =>
      ({
        left: 120,
        top: 12,
        right: 180,
        bottom: 40,
        width: 60,
        height: 28,
        x: 120,
        y: 12,
        toJSON: () => ({}),
      }) as DOMRect
    trigger.addEventListener('contextmenu', (event) => menuVm(wrapper).open(event))

    trigger.dispatchEvent(contextEvent(0, 0))
    await nextTick()
    await nextTick()

    const menu = getMenu()
    expect(menu).not.toBeNull()
    expect(menu!.style.getPropertyValue('--w-context-menu-x')).toBe('120px')
    expect(menu!.style.getPropertyValue('--w-context-menu-y')).toBe('40px')
  })

  it('forwards native aria-label attribute and supports size presets', async () => {
    const wrapper = mount(ContextMenu, {
      props: { items },
      attrs: { 'aria-label': 'Actions' },
      attachTo: document.body,
    })
    wrappers.push(wrapper)
    await openMenu(wrapper)

    expect(getMenu()!.getAttribute('aria-label')).toBe('Actions')
    expect(getMenu()!.classList.contains('w-context-menu--medium')).toBe(true)

    await wrapper.setProps({ size: 'small' })
    expect(getMenu()!.classList.contains('w-context-menu--small')).toBe(true)

    await wrapper.setProps({ size: 'large' })
    expect(getMenu()!.classList.contains('w-context-menu--large')).toBe(true)
  })

  it('renders actions and dividers with menu semantics', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper)

    const menu = getMenu()
    expect(menu).not.toBeNull()
    expect(menu!.getAttribute('role')).toBe('menu')
    expect(menu!.getAttribute('aria-label')).toBe('上下文菜单')

    expect(document.querySelectorAll('.w-context-menu__divider')).toHaveLength(1)
    expect(getItems()).toHaveLength(4)

    const rename = getItems()[0]!
    expect(rename.getAttribute('role')).toBe('menuitem')
    expect(rename.textContent).toContain('重命名')
    expect(rename.querySelector('.w-context-menu__item-icon')?.textContent).toBe('✎')
    expect(rename.querySelector('.w-context-menu__item-suffix')?.textContent).toBe('F2')

    const archive = getItems()[2]!
    expect(archive.disabled).toBe(true)

    const remove = getItems()[3]!
    expect(remove.classList.contains('is-danger')).toBe(true)

    // Focus stays on the menu panel; items are never focusable.
    expect(document.activeElement).toBe(menu)
    expect(getItems().every((item) => item.tabIndex === -1)).toBe(true)
  })

  it('positions the panel at the pointer coordinates', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper, 40, 60)

    const menu = getMenu()!
    expect(menu.style.getPropertyValue('--w-context-menu-x')).toBe('40px')
    expect(menu.style.getPropertyValue('--w-context-menu-y')).toBe('60px')
    expect(menu.style.left).toBe('')
  })

  it('clamps past the viewport edge', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper, 5000, 5000)

    expect(getMenu()!.style.getPropertyValue('--w-context-menu-x')).toBe(
      `${window.innerWidth - 8}px`,
    )
    expect(getMenu()!.style.getPropertyValue('--w-context-menu-y')).toBe(
      `${window.innerHeight - 8}px`,
    )
  })

  it('clamps with the layout size instead of the animated rect', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(240)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(180)

    const wrapper = mountMenu()
    await openMenu(wrapper, 5000, 5000)

    const menu = getMenu()!
    expect(menu.style.getPropertyValue('--w-context-menu-x')).toBe(
      `${window.innerWidth - 240 - 8}px`,
    )
    expect(menu.style.getPropertyValue('--w-context-menu-y')).toBe(
      `${window.innerHeight - 180 - 8}px`,
    )
    expect(menu.dataset.placement).toBe('top')
  })

  it('keeps the native menu when there is nothing actionable', async () => {
    const wrapper = mountMenu({
      items: [{ type: 'divider' }],
    })
    const { event, opened } = await openMenu(wrapper)

    expect(opened).toBe(false)
    expect(event.defaultPrevented).toBe(false)
    expect(getMenu()).toBeNull()

    const emptyWrapper = mountMenu({ items: [] })
    const empty = await openMenu(emptyWrapper)
    expect(empty.opened).toBe(false)
    expect(empty.event.defaultPrevented).toBe(false)
  })

  it('resolves factory items once per opening', async () => {
    const factory = vi.fn(() => [{ key: 'open', label: '打开文档' }])
    const wrapper = mountMenu({ items: factory })
    await openMenu(wrapper)

    expect(factory).toHaveBeenCalledTimes(1)
    expect(getItems()[0]!.textContent).toContain('打开文档')
  })

  it('re-renders array items updated while open', async () => {
    const wrapper = mountMenu({ items: [{ key: 'a', label: 'A' }] })
    await openMenu(wrapper)
    expect(getItems()).toHaveLength(1)

    await wrapper.setProps({
      items: [
        { key: 'a', label: 'A' },
        { key: 'b', label: 'B' },
      ],
    })
    await nextTick()
    expect(getItems()).toHaveLength(2)
  })

  it('selects an action and closes the menu', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper)

    getItems()[0]!.click()
    await nextTick()

    const selected = wrapper.emitted('select')?.[0]?.[0] as ContextMenuSelectDetails
    expect(selected.item.key).toBe('rename')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(getMenu()).toBeNull()
  })

  it('keeps the menu open when closeOnSelect is false', async () => {
    const wrapper = mountMenu({ closeOnSelect: false })
    await openMenu(wrapper)

    getItems()[1]!.click()
    await nextTick()

    expect(wrapper.emitted('select')).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(getMenu()).not.toBeNull()
  })

  it('navigates with arrows, Home/End and activates with Enter', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper)

    expect(document.activeElement).toBe(getMenu())
    expect(getActiveItem()).toBeNull()

    press(getMenu()!, 'ArrowDown')
    await nextTick()
    expect(getActiveItem()).toBe(getItems()[0])
    expect(getMenu()!.getAttribute('aria-activedescendant')).toBe(getItems()[0]!.id)

    press(getMenu()!, 'ArrowDown')
    await nextTick()
    expect(getActiveItem()).toBe(getItems()[1])

    // Disabled "归档" is skipped.
    press(getMenu()!, 'ArrowDown')
    await nextTick()
    expect(getActiveItem()).toBe(getItems()[3])

    press(getMenu()!, 'Home')
    await nextTick()
    expect(getActiveItem()).toBe(getItems()[0])

    press(getMenu()!, 'End')
    await nextTick()
    expect(getActiveItem()).toBe(getItems()[3])

    press(getMenu()!, 'ArrowDown')
    await nextTick()
    expect(getActiveItem()).toBe(getItems()[0])

    press(getMenu()!, 'Enter')
    await nextTick()

    const selected = wrapper.emitted('select')?.[0]?.[0] as ContextMenuSelectDetails
    expect(selected.item.key).toBe('rename')
    expect(getMenu()).toBeNull()
  })

  it('closes on Escape and restores focus to the trigger', async () => {
    const trigger = createTrigger()
    trigger.focus()
    const wrapper = mountMenu()
    await openMenu(wrapper)
    expect(document.activeElement).not.toBe(trigger)

    press(document.activeElement!, 'Escape')
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(getMenu()).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('closes on outside pointerdown without stealing focus back', async () => {
    const trigger = createTrigger()
    trigger.focus()
    const wrapper = mountMenu()
    await openMenu(wrapper)

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(getMenu()).toBeNull()
    expect(document.activeElement).not.toBe(trigger)
  })

  it('does not close on pointerdown inside the menu', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper)

    getMenu()!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(getMenu()).not.toBeNull()
  })

  it('closes on Tab, restoring focus without preventing the default', async () => {
    const trigger = createTrigger()
    trigger.focus()
    const wrapper = mountMenu()
    await openMenu(wrapper)

    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    })
    document.activeElement!.dispatchEvent(event)
    await nextTick()

    expect(event.defaultPrevented).toBe(false)
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(getMenu()).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('does not restore focus when restoreFocus is false', async () => {
    const trigger = createTrigger()
    trigger.focus()
    const wrapper = mountMenu({ restoreFocus: false })
    await openMenu(wrapper)

    press(document.activeElement!, 'Escape')
    await nextTick()

    expect(getMenu()).toBeNull()
    expect(document.activeElement).not.toBe(trigger)
  })

  it('closes on window scroll and resize but not on internal scrolling', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper)

    getMenu()!.dispatchEvent(new Event('scroll', { bubbles: false }))
    await nextTick()
    expect(getMenu()).not.toBeNull()

    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(wrapper.emitted('close')).toHaveLength(1)

    await openMenu(wrapper)
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(wrapper.emitted('close')).toHaveLength(2)
  })

  it('supports controlled open state', async () => {
    const wrapper = mountMenu({ open: false })
    const { opened } = await openMenu(wrapper)

    expect(opened).toBe(true)
    expect(wrapper.emitted('update:open')?.[0]).toEqual([true])
    expect(getMenu()).toBeNull()

    await wrapper.setProps({ open: true })
    await nextTick()
    expect(getMenu()).not.toBeNull()

    await wrapper.setProps({ open: false })
    await nextTick()
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(getMenu()).toBeNull()
  })

  it('applies semantic classes and styles', async () => {
    const wrapper = mountMenu({
      classes: {
        root: 'custom-root',
        item: 'custom-item',
        icon: 'custom-icon',
        label: 'custom-label',
        suffix: 'custom-suffix',
        divider: 'custom-divider',
      },
      styles: { root: { padding: '12px' }, item: { fontWeight: '700' } },
    })
    await openMenu(wrapper)

    const menu = getMenu()!
    expect(menu.classList.contains('custom-root')).toBe(true)
    expect(menu.style.padding).toBe('12px')

    const rename = getItems()[0]!
    expect(rename.classList.contains('custom-item')).toBe(true)
    expect(rename.style.fontWeight).toBe('700')
    expect(rename.querySelector('.custom-icon')).not.toBeNull()
    expect(rename.querySelector('.custom-label')).not.toBeNull()
    expect(rename.querySelector('.custom-suffix')).not.toBeNull()
    expect(document.querySelector('.custom-divider')).not.toBeNull()
  })

  it('cleans up listeners on unmount', async () => {
    const wrapper = mountMenu()
    await openMenu(wrapper)

    wrapper.unmount()
    wrappers.splice(wrappers.indexOf(wrapper), 1)

    expect(() => {
      window.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('resize'))
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    }).not.toThrow()
  })

  it('supports multi-level nested submenus via keyboard and pointer', async () => {
    const nestedItems: ContextMenuItem[] = [
      { key: 'open', label: '打开' },
      {
        key: 'share',
        label: '分享',
        children: [
          { key: 'copy-link', label: '复制链接' },
          {
            key: 'export',
            label: '导出为',
            children: [
              { key: 'pdf', label: 'PDF 文档' },
              { key: 'md', label: 'Markdown' },
            ],
          },
        ],
      },
      { key: 'delete', label: '删除', danger: true },
    ]

    const wrapper = mountMenu({ items: nestedItems })
    await openMenu(wrapper)

    const rootMenu = getMenu()!
    const shareTrigger = getItems()[1]!
    expect(shareTrigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(shareTrigger.getAttribute('aria-expanded')).toBe('false')
    expect(shareTrigger.querySelector('.w-context-menu__item-arrow')).not.toBeNull()

    // Navigate to "分享" and open level-1 submenu with ArrowRight.
    press(rootMenu, 'ArrowDown')
    press(rootMenu, 'ArrowDown')
    await nextTick()
    press(rootMenu, 'ArrowRight')
    await nextTick()

    expect(shareTrigger.getAttribute('aria-expanded')).toBe('true')
    const submenusLevel1 = document.querySelectorAll<HTMLElement>('.w-context-menu--submenu')
    expect(submenusLevel1).toHaveLength(1)
    expect(wrapper.emitted('select')).toBeUndefined()

    // Move to "导出为" and open level-2 submenu with Enter.
    press(rootMenu, 'ArrowDown')
    await nextTick()
    press(rootMenu, 'Enter')
    await nextTick()

    expect(document.querySelectorAll('.w-context-menu--submenu')).toHaveLength(2)

    // Escape closes only the deepest submenu, keeping level-1 open.
    press(rootMenu, 'Escape')
    await nextTick()
    expect(document.querySelectorAll('.w-context-menu--submenu')).toHaveLength(1)
    expect(getMenu()).not.toBeNull()

    // ArrowLeft closes level-1 submenu, keeping root open.
    press(rootMenu, 'ArrowLeft')
    await nextTick()
    expect(document.querySelectorAll('.w-context-menu--submenu')).toHaveLength(0)
    expect(getMenu()).not.toBeNull()

    // Clicking the submenu trigger opens it without closing or emitting select.
    shareTrigger.click()
    await nextTick()
    const level1Panel = document.querySelector<HTMLElement>('.w-context-menu--submenu')!
    expect(level1Panel).not.toBeNull()
    expect(wrapper.emitted('select')).toBeUndefined()

    // Pointerdown inside submenu does not dismiss the menu.
    level1Panel.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(getMenu()).not.toBeNull()

    // Clicking a leaf item in the submenu emits select and closes all panels.
    const leafBtn = level1Panel.querySelector<HTMLButtonElement>('.w-context-menu__item')!
    leafBtn.click()
    await nextTick()

    const selected = wrapper.emitted('select')?.[0]?.[0] as ContextMenuSelectDetails
    expect(selected.item.key).toBe('copy-link')
    expect(getMenu()).toBeNull()
    expect(document.querySelectorAll('.w-context-menu--submenu')).toHaveLength(0)
  })

  it('supports teleportTo: false, custom teleport targets, and default slot content', async () => {
    const inlineWrapper = mount(ContextMenu, {
      props: { items, teleportTo: false },
      attachTo: document.body,
    })
    wrappers.push(inlineWrapper)
    await openMenu(inlineWrapper)
    expect(inlineWrapper.find('.w-context-menu').exists()).toBe(true)

    const host = document.createElement('div')
    document.body.append(host)
    extraElements.push(host)
    const slottedWrapper = mount(ContextMenu, {
      props: { items: [], teleportTo: host },
      slots: {
        default: () => h('div', { class: 'custom-slot-panel' }, 'Custom Panel'),
      },
      attachTo: document.body,
    })
    wrappers.push(slottedWrapper)
    await openMenu(slottedWrapper)
    expect(host.querySelector('.w-context-menu .custom-slot-panel')?.textContent).toBe(
      'Custom Panel',
    )
  })
})
