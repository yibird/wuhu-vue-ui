import type { TiptapEditorToolId } from './types'

/**
 * Default toolbar items rendered when the `tools` prop is omitted.
 */
export const DEFAULT_TIPTAP_TOOLS: readonly TiptapEditorToolId[] = [
  'undo',
  'redo',
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
  'code-block',
  'heading1',
  'heading2',
  'heading3',
  'horizontal-rule',
  'blockquote',
  'bullet-list',
  'ordered-list',
  'task-list',
  'indent',
  'outdent',
  'image',
  'block',
  'font',
  'size',
  'format-painter',
  'subscript',
  'superscript',
  'highlight',
  'color',
  'link',
  'video',
  'attachment',
  'table',
  'emoji',
  'align-left',
  'align-center',
  'align-right',
  'align-justify',
  'preview',
  'print',
  'fullscreen',
  'clear-formatting',
  'ai',
]

/**
 * Deduplicates requested tool IDs in caller order and drops `fullscreen` when
 * `allowFullscreen` is disabled.
 */
export function resolveActiveTools(
  tools: readonly TiptapEditorToolId[] | undefined,
  allowFullscreen: boolean,
): TiptapEditorToolId[] {
  const source = tools ?? DEFAULT_TIPTAP_TOOLS
  const seen = new Set<TiptapEditorToolId>()
  const result: TiptapEditorToolId[] = []

  for (const id of source) {
    if (id === 'fullscreen' && !allowFullscreen) continue
    if (seen.has(id)) continue
    seen.add(id)
    result.push(id)
  }

  return result
}
