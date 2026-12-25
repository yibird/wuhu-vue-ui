import { flushPromises, mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, markRaw, nextTick, onMounted } from 'vue'
import {
  FileViewer,
  fileViewerDarkTheme,
  fileViewerLightTheme,
  registerFileViewerRenderer,
  unregisterFileViewerRenderer,
} from '../../index'

beforeAll(() => {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:file-viewer-test'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  })
})

async function waitForText(text: string, wrapper: ReturnType<typeof mount>, timeout = 4000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    await flushPromises()
    if (wrapper.text().includes(text)) return
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error(`Timed out waiting for text: ${text}\n${wrapper.text()}`)
}

function createPrintRenderer(printResult: boolean, zoom = false) {
  return markRaw(
    defineComponent({
      name: 'TestPrintRenderer',
      props: { source: { type: Object, required: true } },
      emits: ['ready'],
      setup(_props, { emit, expose }) {
        onMounted(() => {
          emit('ready', {
            pageCount: 0,
            capabilities: { zoom, rotate: false, paged: false, print: true },
          })
        })
        expose({ print: () => printResult })
        return () => h('div', { class: 'test-print-renderer' }, 'Test renderer')
      },
    }),
  )
}

async function mountWithRenderer(renderer: ReturnType<typeof createPrintRenderer>) {
  const file = new File(['hello'], 'hello.txt', { type: 'text/plain' })
  const wrapper = mount(FileViewer, {
    props: { file, renderers: { text: renderer } },
  })
  await waitForText('Test renderer', wrapper)
  return wrapper
}

describe('FileViewer', () => {
  it('renders a text file with the lazy-loaded code renderer', async () => {
    const file = new File(['Hello preview\nSecond line'], 'notes.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, {
      props: { file },
    })

    await waitForText('Hello preview', wrapper)
    expect(wrapper.text()).toContain('Second line')
    expect(wrapper.find('.w-file-viewer__title').text()).toBe('notes.txt')
    expect(wrapper.find('[aria-label="Download"]').exists()).toBe(true)
    expect(wrapper.emitted('load')).toBeTruthy()
    expect(wrapper.emitted('ready')).toBeTruthy()
    wrapper.unmount()
  })

  it('uses English by default and supports zh-CN', async () => {
    const file = new File(['content'], 'notes.txt', { type: 'text/plain' })
    const english = mount(FileViewer, { props: { file } })
    await waitForText('content', english)
    expect(english.find('[aria-label="Download"]').exists()).toBe(true)

    const chinese = mount(FileViewer, { props: { file, locale: 'zh-CN' } })
    await waitForText('content', chinese)
    expect(chinese.find('[aria-label="下载"]').exists()).toBe(true)
    english.unmount()
    chinese.unmount()
  })

  it('applies light and dark themes', async () => {
    const file = new File(['theme'], 'theme.txt', { type: 'text/plain' })
    const light = mount(FileViewer, { props: { file, theme: 'light' } })
    expect(light.classes()).toContain('is-light')
    expect(light.attributes('data-w-file-viewer-theme')).toBe('light')
    light.unmount()

    const dark = mount(FileViewer, { props: { file, theme: 'dark' } })
    expect(dark.classes()).toContain('is-dark')
    expect(dark.attributes('data-w-file-viewer-theme')).toBe('dark')
    dark.unmount()
  })

  it('publishes complete light and dark token maps', () => {
    expect(fileViewerLightTheme['--w-file-viewer-surface-active']).toBe('#e2e8f0')
    expect(fileViewerLightTheme['--w-file-viewer-text-tertiary']).toBe('#5b6678')
    expect(fileViewerLightTheme['--w-file-viewer-success']).toBe('#047857')
    expect(fileViewerDarkTheme['--w-file-viewer-text-tertiary']).toBe('#94a3b8')
    expect(fileViewerDarkTheme['--w-file-viewer-on-primary']).toBe('#0f172a')
    for (const token of Object.keys(fileViewerLightTheme)) {
      expect(fileViewerDarkTheme[token], token).toBeTruthy()
    }
  })

  it('follows an explicit app data-theme when theme is auto', async () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const wrapper = mount(FileViewer, { props: { theme: 'auto' } })
    await flushPromises()
    expect(wrapper.classes()).toContain('is-dark')
    wrapper.unmount()
    document.documentElement.removeAttribute('data-theme')
  })

  it('re-resolves auto when the theme prop is applied again', async () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const wrapper = mount(FileViewer, { props: { theme: 'light' } })
    await flushPromises()
    expect(wrapper.classes()).toContain('is-light')

    await wrapper.setProps({ theme: 'auto' })
    await flushPromises()
    expect(wrapper.classes()).toContain('is-dark')

    wrapper.unmount()
    document.documentElement.removeAttribute('data-theme')
  })

  it('defers the previous object URL revocation until after the next tick', async () => {
    let sequence = 0
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:revoke-${++sequence}`)
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const file = new File(['revoke'], 'revoke.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, { props: { file } })
    await waitForText('revoke', wrapper)
    await flushPromises()

    const firstUrl = 'blob:revoke-1'
    revokeObjectURL.mockClear()

    ;(wrapper.vm as unknown as { reload: () => void }).reload()
    expect(revokeObjectURL).not.toHaveBeenCalled()

    await nextTick()
    expect(revokeObjectURL).toHaveBeenCalledWith(firstUrl)

    wrapper.unmount()
    createObjectURL.mockRestore()
    revokeObjectURL.mockRestore()
  })

  it('flushes pending object URL revocations when unmounted', async () => {
    let sequence = 0
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:unmount-${++sequence}`)
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const file = new File(['unmount'], 'unmount.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, { props: { file } })
    await waitForText('unmount', wrapper)
    await flushPromises()

    const firstUrl = 'blob:unmount-1'
    revokeObjectURL.mockClear()

    ;(wrapper.vm as unknown as { reload: () => void }).reload()
    wrapper.unmount()

    expect(revokeObjectURL).toHaveBeenCalledWith(firstUrl)
    createObjectURL.mockRestore()
    revokeObjectURL.mockRestore()
  })

  it('shows the empty state without a source', () => {
    const wrapper = mount(FileViewer)
    expect(wrapper.text()).toContain('No file selected')
    expect(wrapper.find('.w-file-viewer__state').exists()).toBe(true)
    wrapper.unmount()
  })

  it('renders the unsupported fallback', async () => {
    const file = new File(['binary'], 'animation.xyz', { type: 'application/octet-stream' })
    const wrapper = mount(FileViewer, { props: { file } })
    await waitForText('No preview for this format', wrapper)
    expect(wrapper.find('[data-kind="unsupported"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('supports custom messages and slots', async () => {
    const file = new File(['hello'], 'hello.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, {
      props: {
        file,
        messages: { viewer: { download: 'Save file' } },
      },
      slots: {
        'toolbar-actions': '<button class="custom-action">Custom</button>',
      },
    })
    await waitForText('hello', wrapper)
    expect(wrapper.find('.custom-action').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Save file"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows a toast when the renderer cannot open the print window', async () => {
    const wrapper = await mountWithRenderer(createPrintRenderer(false))
    await wrapper.find('[aria-label="Print"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('.w-file-viewer__toast').text()).toContain(
      'Allow pop-ups to print this file.',
    )
    expect(wrapper.emitted('print')).toBeFalsy()
    wrapper.unmount()
  })

  it('emits print when the renderer reports success', async () => {
    const wrapper = await mountWithRenderer(createPrintRenderer(true))
    await wrapper.find('[aria-label="Print"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('print')).toHaveLength(1)
    expect(wrapper.find('.w-file-viewer__toast').exists()).toBe(false)
    wrapper.unmount()
  })

  it('emits download only when the file is saved', async () => {
    const file = new File(['save'], 'save.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, { props: { file } })
    await waitForText('save', wrapper)

    await wrapper.find('[aria-label="Download"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('download')).toHaveLength(1)
    expect(wrapper.emitted('open')).toBeFalsy()
    expect(wrapper.find('.w-file-viewer__toast').text()).toContain('Download started')

    wrapper.unmount()
  })

  it('reports an open action when download falls back to a new tab', async () => {
    const file = new File(['fallback'], 'fallback.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, { props: { file } })
    await waitForText('fallback', wrapper)

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('download blocked')
    })
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window)

    await wrapper.find('[aria-label="Download"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('download')).toBeFalsy()
    expect(wrapper.emitted('open')).toHaveLength(1)
    expect(wrapper.find('.w-file-viewer__toast').text()).toContain(
      'The file could not be saved directly',
    )

    wrapper.unmount()
    createObjectURL.mockRestore()
    open.mockRestore()
  })

  it('reports a failure when neither saving nor opening works', async () => {
    const file = new File(['blocked'], 'blocked.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, { props: { file } })
    await waitForText('blocked', wrapper)

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('download blocked')
    })
    const open = vi.spyOn(window, 'open').mockReturnValue(null)

    await wrapper.find('[aria-label="Download"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('download')).toBeFalsy()
    expect(wrapper.emitted('open')).toBeFalsy()
    expect(wrapper.find('.w-file-viewer__toast').text()).toContain(
      'The file could not be downloaded.',
    )

    wrapper.unmount()
    createObjectURL.mockRestore()
    open.mockRestore()
  })

  it('labels the reset zoom button for assistive technology', async () => {
    const wrapper = await mountWithRenderer(createPrintRenderer(true, true))
    const button = wrapper.find('.w-file-viewer__zoom-value')
    expect(button.attributes('title')).toBeUndefined()
    expect(button.attributes('aria-label')).toBe('Reset zoom to 100%')
    wrapper.unmount()
  })

  it('emits file-drop when a file is dropped on the viewer', async () => {
    const wrapper = mount(FileViewer)
    const file = new File(['dropped'], 'dropped.txt', { type: 'text/plain' })
    const dataTransfer = { types: ['Files'], files: [file] }

    await wrapper.find('.w-file-viewer').trigger('dragover', { dataTransfer })
    expect(wrapper.find('.w-file-viewer__drop-overlay').exists()).toBe(true)

    await wrapper.find('.w-file-viewer').trigger('drop', { dataTransfer })
    expect(wrapper.find('.w-file-viewer__drop-overlay').exists()).toBe(false)
    expect(wrapper.emitted('file-drop')?.[0]?.[0]).toBe(file)
    wrapper.unmount()
  })

  it('supports registering and unregistering a custom lazy renderer', async () => {
    const CustomTextRenderer = defineComponent({
      name: 'CustomRegisteredTextRenderer',
      props: { source: { type: Object, required: true } },
      emits: ['ready'],
      setup(_, { emit }) {
        onMounted(() => emit('ready', { pageCount: 1 }))
        return () => h('div', { class: 'custom-registered-renderer' }, 'registered-renderer-ok')
      },
    })

    registerFileViewerRenderer('text', async () => ({ default: CustomTextRenderer }))
    try {
      const file = new File(['hello'], 'custom.txt', { type: 'text/plain' })
      const wrapper = mount(FileViewer, { props: { file } })
      await waitForText('registered-renderer-ok', wrapper)
      expect(wrapper.find('.custom-registered-renderer').exists()).toBe(true)
      wrapper.unmount()
    } finally {
      unregisterFileViewerRenderer('text')
    }

    const fallbackFile = new File(['restored-built-in'], 'restored.txt', { type: 'text/plain' })
    const restored = mount(FileViewer, { props: { file: fallbackFile } })
    await waitForText('restored-built-in', restored)
    expect(restored.find('.custom-registered-renderer').exists()).toBe(false)
    restored.unmount()
  })

  it('ignores pointermove on ImageRenderer when not actively dragging', async () => {
    const file = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'sample.svg', {
      type: 'image/svg+xml',
    })
    const wrapper = mount(FileViewer, { props: { file } })
    const started = Date.now()
    while (Date.now() - started < 4000) {
      await flushPromises()
      if (wrapper.find('.w-file-viewer__image-viewport').exists()) break
      await new Promise((resolve) => setTimeout(resolve, 20))
    }

    const viewport = wrapper.get('.w-file-viewer__image-viewport')
    const el = viewport.element as HTMLElement
    el.scrollLeft = 10
    el.scrollTop = 10

    const moveEvent = new Event('pointermove', { bubbles: true })
    Object.assign(moveEvent, { clientX: 120, clientY: 140 })
    el.dispatchEvent(moveEvent)
    await nextTick()
    expect(el.scrollLeft).toBe(10)
    expect(el.scrollTop).toBe(10)
    wrapper.unmount()
  })

  it('reacts to runtime data-theme mutations when theme is auto', async () => {
    document.documentElement.setAttribute('data-theme', 'light')
    const wrapper = mount(FileViewer, { props: { theme: 'auto' } })
    await flushPromises()
    expect(wrapper.classes()).toContain('is-light')

    document.documentElement.setAttribute('data-theme', 'dark')
    await flushPromises()
    await nextTick()
    expect(wrapper.classes()).toContain('is-dark')

    wrapper.unmount()
    document.documentElement.removeAttribute('data-theme')
  })

  it('clamps zoom on minZoom/maxZoom changes and disables toolbar zoom buttons at bounds', async () => {
    const file = new File(['zoom'], 'zoom.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, {
      props: {
        file,
        renderers: { text: createPrintRenderer(true, true) },
        initialZoom: 2,
        minZoom: 0.5,
        maxZoom: 3,
      },
    })
    await waitForText('Test renderer', wrapper)

    await wrapper.setProps({ maxZoom: 1.5 })
    await nextTick()
    expect(wrapper.find('.w-file-viewer__zoom-value').text()).toBe('150%')
    expect(wrapper.find('button[aria-label="Zoom in"]').attributes('disabled')).toBeDefined()

    await wrapper.setProps({ minZoom: 1.5 })
    await nextTick()
    expect(wrapper.find('button[aria-label="Zoom out"]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('exits fullscreen when allowFullscreen changes to false', async () => {
    const wrapper = mount(FileViewer, { props: { allowFullscreen: true } })
    await wrapper.find('button[aria-label="Enter fullscreen"]').trigger('click')
    await nextTick()
    expect(wrapper.classes()).toContain('is-fullscreen')

    await wrapper.setProps({ allowFullscreen: false })
    await flushPromises()
    await nextTick()
    expect(wrapper.classes()).not.toContain('is-fullscreen')
    wrapper.unmount()
  })

  it('ignores non-finite zoom and rotation updates and respects contenteditable in keyboard handling', async () => {
    const file = new File(['nav'], 'nav.txt', { type: 'text/plain' })
    const wrapper = mount(FileViewer, {
      props: {
        file,
        renderers: { text: createPrintRenderer(true, true) },
        zoom: 1.5,
        rotation: 90,
      },
    })
    await waitForText('Test renderer', wrapper)

    await wrapper.setProps({ zoom: Number.NaN, rotation: Number.POSITIVE_INFINITY })
    await nextTick()
    const vm = wrapper.vm as unknown as {
      getState: () => { zoom: number; rotation: number }
    }
    expect(vm.getState().zoom).toBe(1.5)
    expect(vm.getState().rotation).toBe(90)

    const editable = document.createElement('div')
    editable.setAttribute('contenteditable', '')
    wrapper.element.appendChild(editable)
    editable.dispatchEvent(new KeyboardEvent('keydown', { key: '+', bubbles: true }))
    await nextTick()
    expect(vm.getState().zoom).toBe(1.5)
    wrapper.unmount()
  })
})
