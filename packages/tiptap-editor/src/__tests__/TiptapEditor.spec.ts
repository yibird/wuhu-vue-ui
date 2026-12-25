import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import TiptapEditor from '../TiptapEditor.vue'
import type { TiptapEditorExpose, TiptapEditorProps } from '../types'

// jsdom does not implement layout APIs used by ProseMirror's scroll-into-view.
const layoutPrototype = Range.prototype as unknown as {
  getClientRects?: () => DOMRectList
  getBoundingClientRect?: () => DOMRect
}
layoutPrototype.getClientRects ??= () => [] as unknown as DOMRectList
layoutPrototype.getBoundingClientRect ??= () => new DOMRect(0, 0, 0, 0)
Element.prototype.scrollIntoView ??= () => {}

function mountEditor(props: TiptapEditorProps = {}) {
  return mount(TiptapEditor, {
    props: { value: '<p>Hello</p>', ...props },
    attachTo: document.body,
  })
}

function exposed(wrapper: ReturnType<typeof mountEditor>): TiptapEditorExpose {
  return wrapper.vm as unknown as TiptapEditorExpose
}

function firePointer(target: EventTarget, type: string, init: Record<string, unknown> = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(event, { button: 0, pointerId: 1, ...init })
  target.dispatchEvent(event)
}

async function waitForEditor(wrapper: ReturnType<typeof mountEditor>) {
  await vi.waitFor(
    async () => {
      await flushPromises()
      await nextTick()
      expect(exposed(wrapper).editor).not.toBeNull()
    },
    { timeout: 3000 },
  )
}

describe('TiptapEditor', () => {
  it('renders the toolbar and initial HTML content', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    expect(wrapper.find('.w-tiptap-editor__toolbar').exists()).toBe(true)
    expect(wrapper.find('.ProseMirror').html()).toContain('Hello')
    expect(wrapper.find('[aria-label="加粗"]').attributes('aria-pressed')).toBe('false')
    wrapper.unmount()
  })

  it('toggles the three heading shortcuts and returns to a paragraph', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)
    for (const level of [1, 2, 3]) {
      const button = wrapper.get(`[data-tool-id="heading${level}"]`)
      await button.trigger('click')
      await flushPromises()
      expect(wrapper.get(`.ProseMirror h${level}`).text()).toBe('Hello')
      expect(button.attributes('aria-pressed')).toBe('true')
      await button.trigger('click')
      await flushPromises()
      expect(wrapper.get('.ProseMirror p').text()).toBe('Hello')
    }
    wrapper.unmount()
  })

  it('shows all toolbar tools by default without a more toggle', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)
    expect(wrapper.find('[data-tool-id="more"]').exists()).toBe(false)
    expect(wrapper.find('[data-tool-id="block"]').exists()).toBe(true)
    expect(wrapper.find('[data-tool-id="ai"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('renders a live preview when preview is enabled', async () => {
    const wrapper = mountEditor({ preview: '' as unknown as boolean })
    await waitForEditor(wrapper)
    await flushPromises()

    await vi.waitFor(
      async () => {
        await flushPromises()
        await nextTick()
        expect(wrapper.get('.w-tiptap-editor__preview').text()).toContain('Hello')
      },
      { timeout: 8000 },
    )

    exposed(wrapper).editor!.commands.selectAll()
    exposed(wrapper).editor!.commands.insertContent('Updated preview')
    await vi.waitFor(
      async () => {
        await flushPromises()
        await nextTick()
        expect(wrapper.get('.w-tiptap-editor__preview').text()).toContain('Updated preview')
      },
      { timeout: 8000 },
    )
    wrapper.unmount()
  })

  it('toggles the preview from the toolbar', async () => {
    const wrapper = mountEditor({ preview: false })
    await waitForEditor(wrapper)

    expect(wrapper.find('.w-tiptap-editor__preview').exists()).toBe(false)
    const button = wrapper.get('button[aria-label="实时预览"]')
    expect(button.attributes('aria-pressed')).toBe('false')

    await button.trigger('click')
    await flushPromises()
    expect(wrapper.find('.w-tiptap-editor__preview').exists()).toBe(true)
    expect(wrapper.emitted('update:preview')?.[0]).toEqual([true])
    expect(button.attributes('aria-pressed')).toBe('true')

    await button.trigger('click')
    await flushPromises()
    expect(wrapper.find('.w-tiptap-editor__preview').exists()).toBe(false)
    expect(wrapper.emitted('update:preview')?.[1]).toEqual([false])
    wrapper.unmount()
  })

  it('resizes the preview panes from the splitter', async () => {
    const wrapper = mountEditor({ preview: true })
    await waitForEditor(wrapper)
    await flushPromises()

    const body = wrapper.get('.w-tiptap-editor__body').element as HTMLElement
    body.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 400)
    const splitter = wrapper.get('.w-tiptap-editor__splitter')

    firePointer(splitter.element, 'pointerdown', { clientX: 500 })
    firePointer(window, 'pointermove', { clientX: 700 })
    await nextTick()
    expect(splitter.attributes('aria-valuenow')).toBe('70')

    firePointer(window, 'pointerup')
    await splitter.trigger('keydown', { key: 'ArrowLeft' })
    expect(splitter.attributes('aria-valuenow')).toBe('68')

    wrapper.unmount()
  })

  it('emits update:value and change when content changes', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    exposed(wrapper).editor!.commands.selectAll()
    exposed(wrapper).editor!.commands.insertContent('Hello world')
    await flushPromises()

    const html = wrapper.emitted('update:value')?.[0]?.[0]
    expect(html).toContain('Hello world')
    expect(wrapper.emitted('change')?.[0]?.[0]).toBe(html)
    wrapper.unmount()
  })

  it('applies marks from the toolbar', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    exposed(wrapper).editor!.commands.selectAll()
    await nextTick()
    await wrapper.get('[aria-label="加粗"]').trigger('click')
    await flushPromises()

    expect(exposed(wrapper).editor!.isActive('bold')).toBe(true)
    expect(wrapper.get('[aria-label="加粗"]').attributes('aria-pressed')).toBe('true')
    expect(exposed(wrapper).getHTML()).toContain('<strong>')
    wrapper.unmount()
  })

  it('renders the placeholder for an empty document', async () => {
    const wrapper = mountEditor({ value: '' })
    await waitForEditor(wrapper)

    const empty = wrapper.find('.ProseMirror p.is-editor-empty')
    expect(empty.exists()).toBe(true)
    expect(empty.attributes('data-placeholder')).toBe('请输入内容…')
    wrapper.unmount()
  })

  it('syncs content when value changes', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    await wrapper.setProps({ value: '<p>Updated</p>' })
    await flushPromises()

    expect(wrapper.find('.ProseMirror').html()).toContain('Updated')
    wrapper.unmount()
  })

  it('hides the toolbar when toolbar=false, editable=false or disabled', async () => {
    for (const props of [{ toolbar: false }, { editable: false }, { disabled: true }]) {
      const wrapper = mountEditor(props)
      await waitForEditor(wrapper)

      expect(wrapper.find('.w-tiptap-editor__toolbar').exists()).toBe(false)
      wrapper.unmount()
    }
  })

  it('inserts images from a URL', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="插入图片"]').trigger('click')
    await vi.waitFor(
      async () => {
        await flushPromises()
        await nextTick()
        expect(
          wrapper.find('.w-tiptap-editor__popover .w-tiptap-editor__link-input').exists(),
        ).toBe(true)
      },
      { timeout: 8000 },
    )
    await wrapper
      .get('.w-tiptap-editor__popover .w-tiptap-editor__link-input')
      .setValue('https://example.com/photo.png')
    await wrapper.get('.w-tiptap-editor__popover').trigger('submit')
    await flushPromises()

    expect(wrapper.find('.ProseMirror img').attributes('src')).toBe('https://example.com/photo.png')
    wrapper.unmount()
  })

  it('uploads files through the imageUpload handler', async () => {
    const upload = vi.fn(async () => 'https://cdn.example.com/photo.png')
    const wrapper = mountEditor({ imageUpload: upload })
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="插入图片"]').trigger('click')
    await flushPromises()
    const input = wrapper.get('.w-tiptap-editor__file-input').element as HTMLInputElement
    const file = new File([new Uint8Array([137, 80, 78, 71])], 'photo.png', { type: 'image/png' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await wrapper.get('.w-tiptap-editor__file-input').trigger('change')
    await flushPromises()

    expect(upload).toHaveBeenCalledWith(file, expect.any(AbortSignal))
    expect(wrapper.find('.ProseMirror img').attributes('src')).toBe(
      'https://cdn.example.com/photo.png',
    )
    expect(wrapper.emitted('image-upload-start')?.[0]?.[0]).toBe(file)
    expect(wrapper.emitted('image-upload-success')?.[0]?.[0]).toBe(
      'https://cdn.example.com/photo.png',
    )
    wrapper.unmount()
  })

  it('emits image-upload-error when a file exceeds the limit', async () => {
    const wrapper = mountEditor({ imageMaxSize: 0.000001, imageUpload: vi.fn() })
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="插入图片"]').trigger('click')
    await flushPromises()
    const input = wrapper.get('.w-tiptap-editor__file-input').element as HTMLInputElement
    const file = new File([new Uint8Array([1, 2, 3, 4])], 'large.png', { type: 'image/png' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await wrapper.get('.w-tiptap-editor__file-input').trigger('change')
    await flushPromises()

    expect(wrapper.emitted('image-upload-error')?.[0]?.[1]).toBe(file)
    expect(wrapper.find('.w-tiptap-editor__error').exists()).toBe(true)
    wrapper.unmount()
  })

  it('inserts a table with the size picked from the grid popover', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    await wrapper.get('[data-tool-id="table"]').trigger('click')
    await vi.waitFor(
      async () => {
        await flushPromises()
        await nextTick()
        expect(document.body.querySelector('.w-tiptap-editor__table-picker')).not.toBeNull()
      },
      { timeout: 8000 },
    )
    expect(document.body.querySelectorAll('.w-tiptap-editor__table-picker-cell')).toHaveLength(64)

    const targetCell = document.body.querySelector<HTMLButtonElement>(
      '[data-rows="2"][data-cols="4"]',
    )!
    targetCell.click()
    await flushPromises()

    expect(document.body.querySelector('.w-tiptap-editor__table-picker')).toBeNull()
    expect(wrapper.findAll('.ProseMirror table')).toHaveLength(1)
    expect(wrapper.findAll('.ProseMirror table tr')).toHaveLength(2)
    expect(wrapper.findAll('.ProseMirror table tr:first-child th')).toHaveLength(4)
    wrapper.unmount()
  })

  it('shows row/column handles on table cells and opens selection dropdown menus', async () => {
    const wrapper = mountEditor({
      value:
        '<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></table>',
    })
    await waitForEditor(wrapper)

    const editorDom = wrapper.get('.ProseMirror').element as HTMLElement
    editorDom.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600)
    const table = wrapper.get('.ProseMirror table').element as HTMLTableElement
    table.getBoundingClientRect = () => new DOMRect(100, 100, 400, 120)
    Array.from(table.rows).forEach((tr, r) => {
      Array.from(tr.cells).forEach((td, c) => {
        td.getBoundingClientRect = () => new DOMRect(100 + c * 200, 100 + r * 40, 200, 40)
      })
    })

    const cell = wrapper.get('.ProseMirror tr:nth-child(2) td:nth-child(1)')
    await vi.waitFor(
      async () => {
        await flushPromises()
        await nextTick()
        cell.element.dispatchEvent(new Event('pointermove', { bubbles: true }))
        await nextTick()
        expect(document.body.querySelector('.w-tiptap-editor__table-handle--col')).not.toBeNull()
      },
      { timeout: 8000 },
    )

    const colHandle = document.body.querySelector<HTMLButtonElement>(
      '.w-tiptap-editor__table-handle--col',
    )
    const rowHandle = document.body.querySelector<HTMLButtonElement>(
      '.w-tiptap-editor__table-handle--row',
    )
    expect(colHandle).not.toBeNull()
    expect(rowHandle).not.toBeNull()

    // Clicking the column handle selects the column and opens its menu.
    firePointer(colHandle!, 'pointerdown', { clientX: 10, clientY: 10 })
    firePointer(window, 'pointerup', { clientX: 10, clientY: 10 })
    await flushPromises()
    await nextTick()

    expect(colHandle?.getAttribute('aria-expanded')).toBe('true')
    const menu = document.body.querySelector<HTMLElement>('.w-tiptap-editor__table-menu')
    expect(menu).not.toBeNull()
    expect(menu?.textContent).toContain('左侧插入列')
    expect(menu?.textContent).toContain('右侧插入列')
    expect(menu?.textContent).toContain('清空内容')
    expect(menu?.textContent).toContain('删除当前列')
    expect(menu?.textContent).toContain('删除表格')

    // Escape closes the menu while keeping the selection.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.w-tiptap-editor__table-menu')).toBeNull()
    expect(exposed(wrapper).editor!.isActive('table')).toBe(true)

    // Clicking the row handle opens the row menu and clears row contents cleanly.
    firePointer(rowHandle!, 'pointerdown', { clientX: 10, clientY: 40 })
    firePointer(window, 'pointerup', { clientX: 10, clientY: 40 })
    await flushPromises()
    await nextTick()

    const clearBtn = document.body.querySelector<HTMLButtonElement>(
      '.w-tiptap-editor__table-menu [data-action-id="clear-contents"]',
    )!
    expect(clearBtn).not.toBeNull()
    clearBtn.click()
    await flushPromises()

    expect(wrapper.get('.ProseMirror tr:nth-child(2)').text().trim()).toBe('')
    expect(wrapper.get('.ProseMirror tr:nth-child(3)').text()).toContain('3')

    // Delete table action removes the table cleanly.
    cell.element.dispatchEvent(new Event('pointermove', { bubbles: true }))
    await nextTick()
    const freshRowHandle = document.body.querySelector<HTMLButtonElement>(
      '.w-tiptap-editor__table-handle--row',
    )!
    firePointer(freshRowHandle, 'pointerdown', { clientX: 10, clientY: 40 })
    firePointer(window, 'pointerup', { clientX: 10, clientY: 40 })
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>(
        '.w-tiptap-editor__table-menu [data-action-id="delete-table"]',
      )!
      .click()
    await flushPromises()

    expect(wrapper.find('.ProseMirror table').exists()).toBe(false)
    wrapper.unmount()
  })

  it('applies font size, paragraph style and sub/superscript marks via custom dropdowns', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const editor = exposed(wrapper).editor!
    editor.commands.selectAll()
    await nextTick()

    await wrapper.get('button[aria-label="字号"]').trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>('.w-tiptap-editor__floating [data-option-value="24px"]')!
      .click()
    await flushPromises()
    expect(editor.getAttributes('textStyle').fontSize).toBe('24px')
    expect(exposed(wrapper).getHTML()).toContain('font-size: 24px')

    editor.commands.selectAll()
    await nextTick()
    await wrapper.get('button[aria-label="字号"]').trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>('.w-tiptap-editor__floating [data-option-value=""]')!
      .click()
    await flushPromises()
    expect(editor.getAttributes('textStyle').fontSize).toBeUndefined()

    await wrapper.get('button[aria-label="段落样式"]').trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>('.w-tiptap-editor__floating [data-option-value="2"]')!
      .click()
    await flushPromises()
    expect(editor.getHTML()).toContain('<h2>')

    editor.commands.selectAll()
    await nextTick()
    await wrapper.get('[aria-label="上标"]').trigger('click')
    await flushPromises()
    expect(editor.isActive('superscript')).toBe(true)
    expect(wrapper.find('.ProseMirror sup').exists()).toBe(true)

    await wrapper.get('[aria-label="下标"]').trigger('click')
    await flushPromises()
    expect(editor.isActive('subscript')).toBe(true)
    expect(wrapper.find('.ProseMirror sub').exists()).toBe(true)
    wrapper.unmount()
  })

  it('indents blocks and inserts an emoji from the teleported emoji picker', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const editor = exposed(wrapper).editor!
    editor.commands.setTextSelection(1)
    await nextTick()

    await wrapper.get('[aria-label="增加缩进"]').trigger('click')
    await flushPromises()
    expect(editor.getAttributes('paragraph').indent).toBe(1)
    expect(wrapper.find('.ProseMirror p').attributes('style')).toContain('margin-left')

    await wrapper.get('[aria-label="减少缩进"]').trigger('click')
    await flushPromises()
    expect(editor.getAttributes('paragraph').indent).toBe(0)

    await wrapper.get('[aria-label="表情"]').trigger('click')
    await flushPromises()
    const emoji = document.body.querySelector<HTMLButtonElement>('.w-tiptap-editor__emoji')!
    const emojiText = emoji.textContent ?? ''
    emoji.click()
    await flushPromises()

    expect(editor.getText()).toContain(emojiText)
    expect(document.body.querySelector('.w-tiptap-editor__emoji-panel')).toBeNull()
    wrapper.unmount()
  })

  it('applies and clears a built-in font family from the custom dropdown', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const editor = exposed(wrapper).editor!
    editor.commands.selectAll()
    await nextTick()

    await wrapper.get('button[aria-label="字体"]').trigger('click')
    await flushPromises()

    const options = Array.from(
      document.body.querySelectorAll<HTMLButtonElement>('.w-tiptap-editor__dropdown-item'),
    )
    expect(options).toHaveLength(8)

    options.find((option) => option.textContent?.includes('Arial'))!.click()
    await flushPromises()

    expect(editor.getAttributes('textStyle').fontFamily).toContain('Arial')
    expect(exposed(wrapper).getHTML()).toContain('font-family')

    editor.commands.selectAll()
    await nextTick()
    await wrapper.get('button[aria-label="字体"]').trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>('.w-tiptap-editor__floating [data-option-value=""]')!
      .click()
    await flushPromises()

    expect(editor.getAttributes('textStyle').fontFamily).toBeUndefined()
    expect(exposed(wrapper).getHTML()).not.toContain('font-family')
    wrapper.unmount()
  })

  it('supports text color palette, multi-color highlight, link editing, justify align, and clear formatting', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const editor = exposed(wrapper).editor!
    editor.commands.selectAll()
    await nextTick()

    // Text color palette
    await wrapper.get('button[aria-label="文字颜色"]').trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>('.w-tiptap-editor__color-swatch[aria-label="#5a54f9"]')!
      .click()
    await flushPromises()
    expect(editor.getAttributes('textStyle').color).toBe('#5a54f9')

    // Multi-color highlight palette
    editor.commands.selectAll()
    await nextTick()
    await wrapper.get('button[aria-label="高亮"]').trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>('.w-tiptap-editor__color-swatch[aria-label="#bbf7d0"]')!
      .click()
    await flushPromises()
    expect(editor.isActive('highlight', { color: '#bbf7d0' })).toBe(true)

    // Link apply, re-open edit, and remove
    editor.commands.selectAll()
    await nextTick()
    await wrapper.get('button[aria-label="链接"]').trigger('click')
    await flushPromises()
    await wrapper.get('.w-tiptap-editor__link-input').setValue('https://example.com')
    await wrapper.get('.w-tiptap-editor__link-form').trigger('submit')
    await flushPromises()
    expect(editor.isActive('link')).toBe(true)

    await wrapper.get('button[aria-label="链接"]').trigger('click')
    await flushPromises()
    expect((wrapper.get('.w-tiptap-editor__link-input').element as HTMLInputElement).value).toBe(
      'https://example.com',
    )
    await wrapper.get('button.is-danger').trigger('click')
    await flushPromises()
    expect(editor.isActive('link')).toBe(false)

    // Justify alignment & clear formatting resets alignment + marks
    await wrapper.get('button[aria-label="两端对齐"]').trigger('click')
    await flushPromises()
    expect(editor.isActive({ textAlign: 'justify' })).toBe(true)

    editor.commands.selectAll()
    await nextTick()
    await wrapper.get('button[aria-label="清除格式"]').trigger('click')
    await flushPromises()
    expect(editor.isActive('highlight')).toBe(false)
    expect(editor.isActive({ textAlign: 'justify' })).toBe(false)

    wrapper.unmount()
  })

  it('toggles task lists and highlights from the toolbar', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const editor = exposed(wrapper).editor!
    editor.commands.setTextSelection(1)
    await nextTick()
    await wrapper.get('[aria-label="任务列表"]').trigger('click')
    await flushPromises()
    expect(editor.isActive('taskList')).toBe(true)
    expect(wrapper.find('ul[data-type="taskList"]').exists()).toBe(true)

    editor.commands.selectAll()
    await nextTick()
    await wrapper.get('[aria-label="高亮"]').trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>('.w-tiptap-editor__color-swatch[aria-label="#fef08a"]')!
      .click()
    await flushPromises()
    expect(editor.isActive('highlight')).toBe(true)
    expect(wrapper.find('.ProseMirror mark').exists()).toBe(true)
    wrapper.unmount()
  })

  it('copies formatting with the format painter', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const editor = exposed(wrapper).editor!
    editor.commands.setContent('<p><strong>Bold</strong> plain</p>')
    editor.commands.setTextSelection({ from: 1, to: 5 })
    await nextTick()

    await wrapper.get('[aria-label="格式刷"]').trigger('click')
    expect(wrapper.get('[aria-label="格式刷"]').classes()).toContain('is-active')

    editor.commands.setTextSelection({ from: 6, to: 11 })
    await nextTick()

    expect(exposed(wrapper).getHTML()).toContain('<strong>plain</strong>')
    expect(wrapper.get('[aria-label="格式刷"]').classes()).not.toContain('is-active')
    wrapper.unmount()
  })

  it('inserts video and attachment blocks from the toolbar', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="插入视频"]').trigger('click')
    await wrapper
      .get('input[aria-label="输入视频地址（mp4 / webm）"]')
      .setValue('https://example.com/demo.mp4')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const video = wrapper.get('.ProseMirror video')
    expect(video.attributes('src')).toBe('https://example.com/demo.mp4')
    expect(video.attributes('controls')).toBeDefined()

    await wrapper.get('[aria-label="插入附件"]').trigger('click')
    await wrapper.get('input[aria-label="输入附件地址"]').setValue('/files/report.pdf')
    await wrapper.get('input[aria-label="附件名称（可选）"]').setValue('季度报告.pdf')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const attachment = wrapper.get('.ProseMirror a[data-attachment]')
    expect(attachment.text()).toBe('季度报告.pdf')
    expect(attachment.attributes('href')).toBe('/files/report.pdf')
    expect(attachment.attributes('download')).toBe('季度报告.pdf')
    wrapper.unmount()
  })

  it('emits an AI request from the toolbar', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="AI 助手"]').trigger('click')
    await wrapper.get('input[aria-label="输入 AI 指令"]').setValue('帮我润色这段文字')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const request = wrapper.emitted('ai')?.[0]?.[0] as { prompt: string } | undefined
    expect(request?.prompt).toBe('帮我润色这段文字')
    wrapper.unmount()
  })

  it('toggles fullscreen and restores body scrolling', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="全屏"]').trigger('click')
    expect(wrapper.classes()).toContain('is-fullscreen')
    expect(document.body.style.overflow).toBe('hidden')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(wrapper.classes()).not.toContain('is-fullscreen')
    expect(document.body.style.overflow).toBe('')
    wrapper.unmount()
  })

  it('syncs aria-disabled and aria-readonly', async () => {
    const wrapper = mountEditor({ editable: false, disabled: true })
    await waitForEditor(wrapper)

    const dom = wrapper.get('.ProseMirror')
    expect(dom.attributes('aria-disabled')).toBe('true')
    expect(dom.attributes('aria-readonly')).toBe('true')
    wrapper.unmount()
  })

  it('keeps a single tab stop and roves with arrow keys', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const stops = wrapper.findAll('[data-tool-id]')
    expect(stops.filter((stop) => stop.attributes('tabindex') === '0')).toHaveLength(1)

    const tabbable = wrapper.get('[data-tool-id="bold"]')
    await tabbable.trigger('focus')
    await tabbable.trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    const focused = document.activeElement as HTMLElement | null
    expect(focused?.dataset.toolId).toBe('italic')
    wrapper.unmount()
  })

  it('dismisses popovers on outside pointerdown', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="插入图片"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.w-tiptap-editor__popover').exists()).toBe(true)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(wrapper.find('.w-tiptap-editor__popover').exists()).toBe(false)
    wrapper.unmount()
  })

  it('hides the fullscreen action when disabled', async () => {
    const wrapper = mountEditor({ allowFullscreen: false })
    await waitForEditor(wrapper)
    expect(wrapper.find('[aria-label="全屏"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('restores a pre-existing body overflow on unmount', async () => {
    document.body.style.overflow = 'scroll'
    const wrapper = mountEditor()
    await waitForEditor(wrapper)
    await wrapper.get('[aria-label="全屏"]').trigger('click')
    expect(document.body.style.overflow).toBe('hidden')

    wrapper.unmount()
    expect(document.body.style.overflow).toBe('scroll')
    document.body.style.overflow = ''
  })

  it('accepts JSON content through setContent', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    exposed(wrapper).setContent(
      {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'JSON content' }] }],
      },
      false,
    )
    await flushPromises()
    expect(exposed(wrapper).getHTML()).toContain('JSON content')
    wrapper.unmount()
  })

  it('renders the character count and can hide it', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)
    expect(wrapper.get('.w-tiptap-editor__footer').text()).toContain('字符')
    wrapper.unmount()

    const hidden = mountEditor({ showCount: false })
    await waitForEditor(hidden)
    expect(hidden.find('.w-tiptap-editor__footer').exists()).toBe(false)
    hidden.unmount()
  })

  it('supports a custom toolbar slot', async () => {
    const wrapper = mount(TiptapEditor, {
      props: { value: '<p>Hello</p>' },
      slots: {
        toolbar: ({ editor }: { editor: unknown }) =>
          h('div', { class: 'custom-toolbar', 'data-ready': Boolean(editor) }),
      },
      attachTo: document.body,
    })
    await waitForEditor(wrapper)

    expect(wrapper.find('.custom-toolbar').exists()).toBe(true)
    expect(wrapper.find('.w-tiptap-editor__toolbar').exists()).toBe(false)
    wrapper.unmount()
  })

  it('merges custom labels', async () => {
    const wrapper = mountEditor({ labels: { bold: '加粗文字' } })
    await waitForEditor(wrapper)

    expect(wrapper.find('[aria-label="加粗文字"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="斜体"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('exposes editor helpers and destroys the instance on unmount', async () => {
    const wrapper = mountEditor()
    await waitForEditor(wrapper)

    const api = exposed(wrapper)
    api.setContent('<p>API</p>', false)
    await flushPromises()
    expect(api.getHTML()).toContain('API')
    expect(api.getJSON().type).toBe('doc')

    const instance = api.editor!
    wrapper.unmount()
    expect(instance.isDestroyed).toBe(true)
  })

  it('exits fullscreen and restores body overflow when allowFullscreen becomes false', async () => {
    const wrapper = mountEditor({ allowFullscreen: true })
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="全屏"]').trigger('click')
    expect(wrapper.classes()).toContain('is-fullscreen')
    expect(document.body.style.overflow).toBe('hidden')

    await wrapper.setProps({ allowFullscreen: false })
    await nextTick()
    expect(wrapper.classes()).not.toContain('is-fullscreen')
    expect(document.body.style.overflow).toBe('')
    wrapper.unmount()
  })

  it('updates editor placeholder attribute when placeholder prop changes', async () => {
    const wrapper = mountEditor({ value: '', placeholder: 'Initial hint' })
    await waitForEditor(wrapper)
    expect(wrapper.get('.ProseMirror p').attributes('data-placeholder')).toBe('Initial hint')

    await wrapper.setProps({ placeholder: 'Updated hint' })
    await flushPromises()
    await nextTick()
    expect(wrapper.get('.ProseMirror p').attributes('data-placeholder')).toBe('Updated hint')
    wrapper.unmount()
  })

  it('renders only requested tools in caller order and deduplicates IDs', async () => {
    const wrapper = mountEditor({
      tools: ['italic', 'bold', 'italic', 'clear-formatting'],
    })
    await waitForEditor(wrapper)

    const ids = wrapper.findAll('[data-tool-id]').map((el) => el.attributes('data-tool-id'))
    expect(ids).toEqual(['italic', 'bold', 'clear-formatting'])

    // Optional extensions omitted from `tools` are not registered.
    const names = exposed(wrapper).editor!.extensionManager.extensions.map((ext) => ext.name)
    expect(names).not.toContain('table')
    expect(names).not.toContain('image')
    expect(names).not.toContain('taskList')
    expect(names).not.toContain('highlight')
    expect(names).not.toContain('textAlign')
    expect(names).not.toContain('textStyle')

    // Clearing formatting still works cleanly without textAlign or indent.
    exposed(wrapper).editor!.commands.selectAll()
    await wrapper.get('[data-tool-id="bold"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-tool-id="clear-formatting"]').trigger('click')
    await flushPromises()
    expect(exposed(wrapper).editor!.isActive('bold')).toBe(false)
    wrapper.unmount()
  })

  it('hides the built-in toolbar bar when tools is an empty array', async () => {
    const wrapper = mountEditor({ tools: [] })
    await waitForEditor(wrapper)
    expect(wrapper.find('.w-tiptap-editor__toolbar-wrap').exists()).toBe(false)
    wrapper.unmount()
  })

  it('auto-loads extensions required by initial HTML even when omitted from tools', async () => {
    const wrapper = mountEditor({
      tools: ['bold', 'italic'],
      value: '<table><tr><th>A</th></tr><tr><td>1</td></tr></table>',
    })
    await waitForEditor(wrapper)

    const names = exposed(wrapper).editor!.extensionManager.extensions.map((ext) => ext.name)
    expect(names).toContain('table')
    expect(wrapper.find('.ProseMirror table').exists()).toBe(true)
    wrapper.unmount()
  })

  it('respects allowFullscreen=false even when fullscreen is listed in tools', async () => {
    const wrapper = mountEditor({ tools: ['bold', 'fullscreen'], allowFullscreen: false })
    await waitForEditor(wrapper)
    const ids = wrapper.findAll('[data-tool-id]').map((el) => el.attributes('data-tool-id'))
    expect(ids).toEqual(['bold'])
    wrapper.unmount()
  })

  it('keeps uploading=true until the latest overlapping upload settles in ImageForm', async () => {
    const resolvers: { resolve: (url: string) => void; signal?: AbortSignal }[] = []
    const upload = vi.fn((_file: File, signal?: AbortSignal) => {
      return new Promise<string>((resolve) => {
        resolvers.push({ resolve, signal })
      })
    })
    const wrapper = mountEditor({ imageUpload: upload })
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="插入图片"]').trigger('click')
    await flushPromises()

    const fileInput = wrapper.get('.w-tiptap-editor__file-input')
    const triggerFile = async (name: string) => {
      const file = new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' })
      Object.defineProperty(fileInput.element, 'files', { value: [file], configurable: true })
      await fileInput.trigger('change')
      await nextTick()
    }

    await triggerFile('first.png')
    await triggerFile('second.png')
    expect(resolvers).toHaveLength(2)
    expect(resolvers[0]?.signal?.aborted).toBe(true)
    expect(resolvers[1]?.signal?.aborted).toBe(false)

    // Resolving the first (aborted) upload must not clear uploading state for the second upload.
    resolvers[0]!.resolve('https://cdn.example.com/first.png')
    await flushPromises()
    const uploadBtn = wrapper.get('.w-tiptap-editor__popover button[type="button"]')
    expect(uploadBtn.attributes('disabled')).toBeDefined()

    resolvers[1]!.resolve('https://cdn.example.com/second.png')
    await flushPromises()
    expect(wrapper.find('.ProseMirror img').attributes('src')).toBe(
      'https://cdn.example.com/second.png',
    )
    wrapper.unmount()
  })

  it('closes the table menu on Escape before exiting fullscreen', async () => {
    const wrapper = mountEditor({
      value: '<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>',
    })
    await waitForEditor(wrapper)

    await wrapper.get('[aria-label="全屏"]').trigger('click')
    await nextTick()
    expect(wrapper.classes()).toContain('is-fullscreen')

    const editorDom = wrapper.get('.ProseMirror').element as HTMLElement
    editorDom.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600)
    const table = wrapper.get('.ProseMirror table').element as HTMLTableElement
    table.getBoundingClientRect = () => new DOMRect(100, 100, 400, 80)
    Array.from(table.rows).forEach((tr, r) => {
      Array.from(tr.cells).forEach((td, c) => {
        td.getBoundingClientRect = () => new DOMRect(100 + c * 200, 100 + r * 40, 200, 40)
      })
    })

    const cell = wrapper.get('.ProseMirror tr:nth-child(2) td:nth-child(1)')
    await vi.waitFor(
      async () => {
        await flushPromises()
        await nextTick()
        cell.element.dispatchEvent(new Event('pointermove', { bubbles: true }))
        await nextTick()
        expect(document.body.querySelector('.w-tiptap-editor__table-handle--col')).not.toBeNull()
      },
      { timeout: 8000 },
    )

    const colHandle = document.body.querySelector<HTMLButtonElement>(
      '.w-tiptap-editor__table-handle--col',
    )!
    firePointer(colHandle, 'pointerdown', { clientX: 10, clientY: 10 })
    firePointer(window, 'pointerup', { clientX: 10, clientY: 10 })
    await flushPromises()
    await nextTick()
    expect(document.body.querySelector('.w-tiptap-editor__table-menu')).not.toBeNull()

    // First Escape closes table menu and keeps fullscreen open.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.w-tiptap-editor__table-menu')).toBeNull()
    expect(wrapper.classes()).toContain('is-fullscreen')

    // Second Escape exits fullscreen.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(wrapper.classes()).not.toContain('is-fullscreen')
    wrapper.unmount()
  })
})
