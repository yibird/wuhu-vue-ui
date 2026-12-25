import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import CommandMenu from '../command-menu.vue'
import type {
  CommandMenuEmptySlotProps,
  CommandMenuExpose,
  CommandMenuItem,
  CommandMenuItemSlotProps,
} from '../types'

const baseItems: CommandMenuItem[] = [
  {
    key: 'dashboard',
    label: '工作台',
    description: '今日概览',
    group: '导航',
    keywords: ['首页', 'home'],
    shortcut: 'G D',
  },
  { key: 'users', label: '用户管理', group: '导航' },
  { key: 'legacy', label: '旧版控制台', group: '导航', disabled: true },
  { key: 'create-user', label: '新建用户', group: '操作', keywords: ['添加用户'] },
  { key: 'settings', label: '系统设置', group: '设置' },
  { key: 'help', label: '帮助中心', description: 'docs' },
]

const wrappers: VueWrapper[] = []

function mountMenu(props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
  const wrapper = mount(CommandMenu, {
    props: { items: baseItems, ...props },
    attachTo: document.body,
    ...options,
  })
  wrappers.push(wrapper)
  return wrapper
}

function vm(wrapper: VueWrapper) {
  return wrapper.vm as unknown as CommandMenuExpose
}

function panel() {
  return document.querySelector<HTMLElement>('.w-command-menu__panel')
}

function getInput() {
  return panel()!.querySelector<HTMLInputElement>('input')!
}

function getOptions() {
  return Array.from(panel()!.querySelectorAll<HTMLElement>('[role="option"]'))
}

function getLabels() {
  return getOptions().map((el) => el.querySelector('.w-command-menu__item-label')!.textContent!)
}

function getGroupLabels() {
  return Array.from(panel()!.querySelectorAll('.w-command-menu__group-label')).map(
    (el) => el.textContent!,
  )
}

function getActiveLabel(): string | undefined {
  const active = panel()!.querySelector('.w-command-menu__item.is-active')
  return active?.querySelector('.w-command-menu__item-label')?.textContent ?? undefined
}

async function setInputValue(value: string) {
  const input = getInput()
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

async function press(target: EventTarget, key: string, init: KeyboardEventInit = {}) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )
  await nextTick()
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
  document.body.style.overflow = ''
  document.documentElement.style.scrollbarGutter = ''
})

describe('CommandMenu (modal)', () => {
  it('renders a modal dialog when open without a default header and focuses the search input', async () => {
    mountMenu({ open: true }, { attrs: { 'aria-label': '快速命令' } })
    await flush()

    const dialog = panel()
    expect(dialog).not.toBeNull()
    expect(dialog!.getAttribute('role')).toBe('dialog')
    expect(dialog!.getAttribute('aria-modal')).toBe('true')
    expect(dialog!.getAttribute('aria-label')).toBe('快速命令')
    expect(dialog!.querySelector('.w-command-menu__header')).toBeNull()
    expect(dialog!.querySelector<HTMLElement>('.w-command-menu__list')!.style.maxHeight).toBe(
      '320px',
    )
    expect(document.querySelector('.w-command-menu__backdrop')).not.toBeNull()
    expect(getInput()).toBe(document.activeElement)
  })

  it('uses SlidingHighlight as the scrollable result list container', async () => {
    mountMenu({ open: true })
    await flush()

    const list = panel()!.querySelector('.w-command-menu__list')
    expect(list?.classList.contains('w-sliding-highlight')).toBe(true)
  })

  it('virtualizes long lists and renders only the visible window', async () => {
    const manyItems: CommandMenuItem[] = Array.from({ length: 200 }, (_, index) => ({
      key: `command-${index}`,
      label: `命令 ${index}`,
      group: index < 100 ? '第一组' : '第二组',
    }))

    mountMenu({ open: true, virtual: true, items: manyItems })
    await flush()

    const list = panel()!.querySelector<HTMLElement>('.w-command-menu__list--virtual')
    expect(list).not.toBeNull()
    expect(panel()!.querySelector('.w-sliding-highlight')).toBeNull()

    const rendered = getOptions()
    expect(rendered.length).toBeGreaterThan(0)
    expect(rendered.length).toBeLessThan(200)
    expect(getLabels()[0]).toBe('命令 0')
    expect(panel()!.querySelector('.w-command-menu__virtual-row--label')?.textContent).toContain(
      '第一组',
    )
  })

  it('filters and navigates inside the virtualized list', async () => {
    const manyItems: CommandMenuItem[] = Array.from({ length: 120 }, (_, index) => ({
      key: `command-${index}`,
      label: index === 77 ? '唯一目标' : `命令 ${index}`,
    }))

    const wrapper = mountMenu({ open: true, virtual: true, items: manyItems })
    await flush()

    const input = getInput()
    input.value = '唯一目标'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    expect(getOptions()).toHaveLength(1)
    expect(getLabels()).toEqual(['唯一目标'])

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await flush()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ key: 'command-77' })
  })

  it('falls back to the default accessible name', async () => {
    mountMenu({ open: true })
    await flush()

    expect(panel()!.getAttribute('aria-label')).toBe('命令面板')
  })

  it('applies width, height, maxHeight and overlay z-index', async () => {
    mountMenu({ open: true, width: 540, height: 400, maxHeight: 260, zIndex: 2400 })
    await flush()

    const dialog = panel()!
    const overlay = document.querySelector<HTMLElement>('.w-command-menu')!
    expect(dialog.style.width).toBe('540px')
    expect(dialog.style.height).toBe('400px')
    expect(dialog.querySelector<HTMLElement>('.w-command-menu__list')!.style.maxHeight).toBe(
      '260px',
    )
    expect(overlay.style.zIndex).toBe('2400')
  })

  it('teleports into a custom target and supports disabling teleport via teleportTo', async () => {
    const target = document.createElement('div')
    target.id = 'command-menu-root'
    document.body.append(target)

    const teleported = mountMenu({ open: true, teleportTo: '#command-menu-root' })
    await flush()

    expect(target.querySelector('.w-command-menu__panel')).not.toBeNull()
    teleported.unmount()
    wrappers.splice(wrappers.indexOf(teleported), 1)

    const inline = mountMenu({ open: true, teleportTo: false })
    await flush()

    expect(inline.element.parentElement?.querySelector('.w-command-menu__panel')).not.toBeNull()
    expect(inline.find('.w-command-menu__panel').exists()).toBe(true)
  })

  it('opens imperatively and closes with Escape without binding Mod+K', async () => {
    const wrapper = mountMenu()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flush()
    expect(wrapper.emitted('update:open')).toBeUndefined()
    expect(panel()).toBeNull()

    vm(wrapper).open()
    await flush()

    expect(wrapper.emitted('update:open')?.[0]).toEqual([true])
    expect(wrapper.emitted('open')).toHaveLength(1)
    expect(panel()).not.toBeNull()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flush()

    expect(wrapper.emitted('close')?.at(-1)).toEqual(['escape'])
    expect(panel()).toBeNull()
  })

  it('closes on outside pointerdown but not inside the panel', async () => {
    const wrapper = mountMenu()
    vm(wrapper).open()
    await flush()

    panel()!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flush()
    expect(panel()).not.toBeNull()

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flush()

    expect(wrapper.emitted('close')?.at(-1)).toEqual(['backdrop'])
    expect(panel()).toBeNull()
  })

  it('closes on selection by default and keeps open when closeOnSelect is false', async () => {
    const wrapper = mountMenu()
    vm(wrapper).open()
    await flush()

    getOptions()[0]!.click()
    await flush()

    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ key: 'dashboard' })
    expect(wrapper.emitted('update:value')?.[0]).toEqual(['dashboard'])
    expect(wrapper.emitted('close')?.at(-1)).toEqual(['select'])
    expect(panel()).toBeNull()

    const persistent = mountMenu({ closeOnSelect: false })
    vm(persistent).open()
    await flush()

    getOptions()[0]!.click()
    await flush()

    expect(persistent.emitted('select')).toHaveLength(1)
    expect(panel()).not.toBeNull()
  })

  it('restores focus to the trigger after Escape and locks body scroll while open', async () => {
    const trigger = document.createElement('button')
    trigger.textContent = 'open'
    document.body.append(trigger)
    trigger.focus()

    const wrapper = mountMenu()
    vm(wrapper).open()
    await flush()
    expect(document.activeElement).toBe(getInput())
    expect(document.body.style.overflow).toBe('hidden')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flush()

    expect(document.activeElement).toBe(trigger)
    expect(document.body.style.overflow).toBe('')
  })

  it('filters by label, description, keywords and supports custom filters', async () => {
    const wrapper = mountMenu({ open: true })
    await flush()

    await setInputValue('用户')
    expect(getLabels()).toEqual(['用户管理', '新建用户'])

    await setInputValue('今日')
    expect(getLabels()).toEqual(['工作台'])

    await setInputValue('docs')
    expect(getLabels()).toEqual(['帮助中心'])

    await setInputValue('不存在')
    expect(getOptions()).toHaveLength(0)
    expect(panel()!.querySelector('.w-command-menu__empty')?.textContent).toContain(
      '未找到匹配的命令',
    )
    expect(wrapper.emitted('search')?.at(-1)).toEqual(['不存在'])

    wrapper.unmount()
    wrappers.splice(wrappers.indexOf(wrapper), 1)

    mountMenu({
      open: true,
      filter: (item: CommandMenuItem, search: string) =>
        search === 'gzt' ? item.key === 'dashboard' : item.label.includes(search),
    })
    await flush()

    await setInputValue('gzt')
    expect(getLabels()).toEqual(['工作台'])
  })

  it('groups items in first-appearance order and hides empty groups', async () => {
    mountMenu({ open: true })
    await flush()

    expect(getGroupLabels()).toEqual(['导航', '操作', '设置'])

    await setInputValue('新建')
    expect(getGroupLabels()).toEqual(['操作'])
    expect(getLabels()).toEqual(['新建用户'])
  })

  it('navigates across groups with arrow keys, skipping disabled items, and selects with Enter', async () => {
    const wrapper = mountMenu({ open: true })
    await flush()

    const input = getInput()
    expect(getActiveLabel()).toBeUndefined()

    await press(input, 'ArrowDown')
    expect(getActiveLabel()).toBe('工作台')

    await press(input, 'ArrowDown')
    expect(getActiveLabel()).toBe('用户管理')

    // Disabled "旧版控制台" is skipped.
    await press(input, 'ArrowDown')
    expect(getActiveLabel()).toBe('新建用户')

    await press(input, 'End')
    expect(getActiveLabel()).toBe('帮助中心')

    await press(input, 'Home')
    expect(getActiveLabel()).toBe('工作台')

    await press(input, 'Enter')
    await flush()

    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ key: 'dashboard' })
    expect(wrapper.emitted('update:value')?.[0]).toEqual(['dashboard'])
  })

  it('ignores Enter during IME composition', async () => {
    const wrapper = mountMenu({ open: true })
    await flush()

    const input = getInput()
    input.dispatchEvent(new Event('compositionstart'))
    await press(input, 'Enter')
    expect(wrapper.emitted('select')).toBeUndefined()

    input.dispatchEvent(new Event('compositionend'))
    await press(input, 'ArrowDown')
    await press(input, 'Enter')
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  it('renders header, item, empty, and footer slots and applies semantic classes/styles', async () => {
    mountMenu(
      {
        open: true,
        classes: {
          overlay: 'custom-overlay',
          panel: 'custom-panel',
          list: 'custom-list',
          item: 'custom-item',
        },
        styles: {
          panel: { backgroundColor: 'rgb(1, 2, 3)' },
          list: { maxHeight: '220px' },
        },
      },
      {
        slots: {
          header: () => h('span', { class: 'slot-header' }, '自定义头部'),
          footer: () => h('span', { class: 'slot-footer' }, '自定义底部'),
          item: (props: CommandMenuItemSlotProps) =>
            h('span', { class: 'slot-item' }, `${props.index}:${props.item.label}`),
          empty: (props: CommandMenuEmptySlotProps) =>
            h('span', { class: 'slot-empty' }, `无结果:${props.query}`),
        },
      },
    )
    await flush()

    const dialog = panel()!
    expect(document.querySelector('.custom-overlay')).not.toBeNull()
    expect(dialog.classList.contains('custom-panel')).toBe(true)
    expect(dialog.style.backgroundColor).toBe('rgb(1, 2, 3)')
    expect(dialog.querySelector('.slot-header')?.textContent).toBe('自定义头部')
    expect(dialog.querySelector('.slot-footer')?.textContent).toBe('自定义底部')
    expect(dialog.querySelector('.slot-item')?.textContent).toBe('0:工作台')

    const list = dialog.querySelector<HTMLElement>('.w-command-menu__list')!
    expect(list.classList.contains('custom-list')).toBe(true)
    expect(list.style.maxHeight).toBe('220px')

    await setInputValue('不存在')
    expect(dialog.querySelector('.slot-empty')?.textContent).toBe('无结果:不存在')
  })

  it('warns about duplicate keys in dev mode without throwing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const items: CommandMenuItem[] = [
      { key: 'dup', label: '第一项' },
      { key: 'dup', label: '第二项' },
    ]

    expect(() => mountMenu({ open: true, items })).not.toThrow()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Duplicate item key'))
    warn.mockRestore()
  })

  it('hides empty list wrapper, mirrors ancestor theme, and preserves highlight key across item updates', async () => {
    const scopedHost = document.createElement('div')
    scopedHost.setAttribute('data-theme', 'dark')
    const trigger = document.createElement('button')
    scopedHost.append(trigger)
    document.body.append(scopedHost)
    trigger.focus()

    const wrapper = mountMenu({ open: true })
    await flush()

    const overlay = document.querySelector<HTMLElement>('.w-command-menu')!
    expect(overlay.getAttribute('data-theme')).toBe('dark')

    await press(getInput(), 'ArrowDown')
    await press(getInput(), 'ArrowDown')
    expect(getActiveLabel()).toBe('用户管理')

    // Prepending an item keeps highlight on "用户管理" instead of jumping index.
    await wrapper.setProps({
      items: [{ key: 'prepended', label: '新增顶部项' }, ...baseItems],
    })
    await flush()
    expect(getActiveLabel()).toBe('用户管理')

    // Filtering to zero results hides the empty list wrapper.
    await setInputValue('不存在')
    const list = panel()!.querySelector<HTMLElement>('.w-command-menu__list')!
    expect(list.style.display).toBe('none')
  })

  it('ignores select when the menu is closed', async () => {
    const wrapper = mountMenu({ open: true })
    await flush()

    const firstOption = getOptions()[0]!
    await wrapper.setProps({ open: false })
    firstOption.click()
    await flush()

    expect(wrapper.emitted('select')).toBeUndefined()
  })
})
