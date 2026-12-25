import type { Extensions } from '@tiptap/core'
import Placeholder from '@tiptap/extension-placeholder'
import StarterKit from '@tiptap/starter-kit'
import type { TiptapEditorToolId } from './types'

export { sanitizeImageUrl, sanitizeUrl } from './url'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    fontFamily: {
      /** Applies a CSS `font-family` to the current selection. */
      setFontFamily: (fontFamily: string) => ReturnType
      /** Removes the font family while keeping other text styles. */
      unsetFontFamily: () => ReturnType
    }
    fontSize: {
      /** Applies a CSS `font-size` to the current selection. */
      setFontSize: (fontSize: string) => ReturnType
      /** Removes the font size while keeping other text styles. */
      unsetFontSize: () => ReturnType
    }
    subscript: {
      /** Toggles the `<sub>` mark. */
      toggleSubscript: () => ReturnType
    }
    superscript: {
      /** Toggles the `<sup>` mark. */
      toggleSuperscript: () => ReturnType
    }
    indent: {
      /** Adds one indent level to the current block. */
      increaseIndent: () => ReturnType
      /** Removes one indent level from the current block. */
      decreaseIndent: () => ReturnType
    }
    video: {
      /** Inserts a `<video controls>` block. */
      setVideo: (src: string) => ReturnType
    }
    attachment: {
      /** Inserts a downloadable attachment link block. */
      setAttachment: (attributes: { href: string; name?: string }) => ReturnType
    }
  }
}

export interface LazyExtensionFlags {
  textAlign: boolean
  textStyle: boolean
  highlight: boolean
  image: boolean
  table: boolean
  taskList: boolean
  subscript: boolean
  superscript: boolean
  indent: boolean
  video: boolean
  attachment: boolean
}

const TEXT_ALIGN_TOOLS = new Set<TiptapEditorToolId>([
  'align-left',
  'align-center',
  'align-right',
  'align-justify',
])

const TEXT_STYLE_TOOLS = new Set<TiptapEditorToolId>(['font', 'size', 'color'])

/**
 * Determines which optional extensions must be loaded based on requested
 * toolbar items and tags already present in the initial HTML content.
 */
export function detectLazyExtensions(
  tools: readonly TiptapEditorToolId[] | undefined,
  initialHtml: string,
): LazyExtensionFlags {
  if (!tools) {
    return {
      textAlign: true,
      textStyle: true,
      highlight: true,
      image: true,
      table: true,
      taskList: true,
      subscript: true,
      superscript: true,
      indent: true,
      video: true,
      attachment: true,
    }
  }

  const toolSet = new Set(tools)
  const html = initialHtml || ''

  return {
    textAlign:
      Array.from(TEXT_ALIGN_TOOLS).some((id) => toolSet.has(id)) || /text-align\s*:/i.test(html),
    textStyle:
      Array.from(TEXT_STYLE_TOOLS).some((id) => toolSet.has(id)) ||
      /font-family\s*:|font-size\s*:|color\s*:/i.test(html),
    highlight: toolSet.has('highlight') || /<mark[\s>]/i.test(html),
    image: toolSet.has('image') || /<img[\s>]/i.test(html),
    table: toolSet.has('table') || /<table[\s>]/i.test(html),
    taskList: toolSet.has('task-list') || /data-type=["']?taskList/i.test(html),
    subscript: toolSet.has('subscript') || /<sub[\s>]/i.test(html),
    superscript: toolSet.has('superscript') || /<sup[\s>]/i.test(html),
    indent: toolSet.has('indent') || toolSet.has('outdent') || /margin-left\s*:/i.test(html),
    video: toolSet.has('video') || /<video[\s>]/i.test(html),
    attachment: toolSet.has('attachment') || /data-attachment/i.test(html),
  }
}

export function hasLazyExtensions(flags: LazyExtensionFlags): boolean {
  return Object.values(flags).some(Boolean)
}

/**
 * Lightweight core extensions bundled directly in the entry chunk so editors
 * using only StarterKit tools mount synchronously with zero async overhead.
 */
export function createCoreExtensions(
  placeholder: () => string,
  extra: Extensions = [],
): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true },
    }),
    Placeholder.configure({ placeholder, includeChildren: false }),
    ...extra,
  ]
}

/**
 * Loads only the requested optional extensions in parallel via dynamic imports
 * so unused packages (e.g. table, image, highlight, task-list) stay out of the
 * initial bundle.
 */
export async function loadTiptapExtensions(
  placeholder: () => string,
  flags: LazyExtensionFlags,
  extra: Extensions = [],
): Promise<Extensions> {
  const tasks: Promise<Extensions>[] = []

  if (flags.textAlign) {
    tasks.push(
      import('@tiptap/extension-text-align').then(({ default: TextAlign }) => [
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
      ]),
    )
  }

  if (flags.textStyle) {
    tasks.push(
      import('./extensions/textStyle').then(({ createTextStyleExtensions }) =>
        createTextStyleExtensions(),
      ),
    )
  }

  if (flags.subscript || flags.superscript || flags.indent) {
    tasks.push(
      import('./extensions/extras').then(
        ({ createIndentExtension, createSubscriptExtension, createSuperscriptExtension }) => {
          const result: Extensions = []
          if (flags.subscript) result.push(createSubscriptExtension())
          if (flags.superscript) result.push(createSuperscriptExtension())
          if (flags.indent) result.push(createIndentExtension())
          return result
        },
      ),
    )
  }

  if (flags.highlight) {
    tasks.push(
      import('@tiptap/extension-highlight').then(({ default: Highlight }) => [
        Highlight.configure({ multicolor: true }),
      ]),
    )
  }

  if (flags.image) {
    tasks.push(
      import('./extensions/image').then(({ createImageExtension }) => [createImageExtension()]),
    )
  }

  if (flags.video || flags.attachment) {
    tasks.push(
      import('./extensions/media').then(({ createAttachmentExtension, createVideoExtension }) => {
        const result: Extensions = []
        if (flags.video) result.push(createVideoExtension())
        if (flags.attachment) result.push(createAttachmentExtension())
        return result
      }),
    )
  }

  if (flags.table) {
    tasks.push(
      import('@tiptap/extension-table').then(({ Table, TableCell, TableHeader, TableRow }) => [
        Table.configure({ resizable: true, cellMinWidth: 48, handleWidth: 5 }),
        TableRow,
        TableHeader,
        TableCell,
      ]),
    )
  }

  if (flags.taskList) {
    tasks.push(
      Promise.all([
        import('@tiptap/extension-task-list'),
        import('@tiptap/extension-task-item'),
      ]).then(([{ default: TaskList }, { default: TaskItem }]) => [
        TaskList,
        TaskItem.configure({ nested: true }),
      ]),
    )
  }

  const loaded = (await Promise.all(tasks)).flat()
  return [...createCoreExtensions(placeholder, []), ...loaded, ...extra]
}
