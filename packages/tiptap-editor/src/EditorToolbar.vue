<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { vTooltip } from '@wuhu-vue-ui/tooltip'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import ImageForm from './ImageForm.vue'
import ToolbarIcon from './ToolbarIcon.vue'
import { sanitizeImageUrl, sanitizeUrl } from './extensions'
import { computeFloatingPosition, resolveScopedTheme, type FloatingPosition } from './floating'
import { TIPTAP_FONT_FAMILIES } from './fonts'
import type { ToolbarIconName } from './icons'
import type { TiptapEditorImageUpload, TiptapEditorLabels } from './types'

const props = defineProps<{
  editor: Editor
  labels: TiptapEditorLabels
  disabled?: boolean
  uploadImage: TiptapEditorImageUpload
  imageAccept: string
  fullscreen?: boolean
  allowFullscreen?: boolean
  preview?: boolean
}>()

const emit = defineEmits<{
  error: [error: Error, file: File | null]
  ai: [request: { editor: Editor; prompt: string }]
  'toggle-fullscreen': []
  'toggle-preview': []
  'popover-change': [open: boolean]
}>()

function handleImageError(error: Error, file: File | null) {
  emit('error', error, file)
}

interface ToolbarItem {
  id: string
  label: string
  icon?: ToolbarIconName
  text?: string
  textClass?: string
  toggle?: boolean
  active?: boolean
  disabled?: boolean
  action?: () => void
}

type FloatingKind = 'block' | 'font' | 'size' | 'color' | 'highlight' | 'table' | 'emoji'
type SubbarKind = 'link' | 'image' | 'video' | 'attachment' | 'ai'
type Popover = FloatingKind | SubbarKind | null

const FLOATING_KINDS = new Set<Popover>([
  'block',
  'font',
  'size',
  'color',
  'highlight',
  'table',
  'emoji',
])

const popover = ref<Popover>(null)
const isFloatingPopover = computed(() => FLOATING_KINDS.has(popover.value))
const floatingRef = ref<HTMLElement>()
const floatingAnchor = shallowRef<HTMLElement | null>(null)
const floatingPos = ref<FloatingPosition>({ x: 0, y: 0, placement: 'bottom' })
const scopedTheme = ref<'dark' | 'light' | undefined>(undefined)

const linkValue = ref('')
const linkEditingExisting = ref(false)
const subbarError = ref('')
const linkInput = ref<HTMLInputElement>()
const videoInput = ref<HTMLInputElement>()
const attachmentInput = ref<HTMLInputElement>()
const aiInput = ref<HTMLInputElement>()
const customColorInput = ref<HTMLInputElement>()
const toolbarRef = ref<HTMLElement>()
const activeToolId = ref('')
let refreshScheduled = false
let unmounted = false
const printCleanups = new Set<() => void>()

watch(popover, (next) => {
  emit('popover-change', next !== null)
})

function updateFloatingPosition() {
  if (!isFloatingPopover.value || !floatingAnchor.value || !floatingRef.value) return
  floatingPos.value = computeFloatingPosition(floatingAnchor.value, floatingRef.value, {
    offset: 6,
    margin: 8,
  })
}

function syncScopedTheme() {
  scopedTheme.value = resolveScopedTheme(toolbarRef.value)
}

function canMutate(): boolean {
  return !props.disabled && !props.editor.isDestroyed && props.editor.isEditable
}

function openFloating(kind: FloatingKind, triggerId: string) {
  if (!canMutate()) return
  subbarError.value = ''
  if (popover.value === kind) {
    popover.value = null
    floatingAnchor.value = null
    return
  }

  syncScopedTheme()
  const trigger =
    toolbarRef.value?.querySelector<HTMLElement>(`[data-tool-id="${triggerId}"]`) ?? null
  floatingAnchor.value = trigger
  if (kind === 'table') {
    tablePickerRows.value = 0
    tablePickerCols.value = 0
  }
  if (trigger) {
    const rect = trigger.getBoundingClientRect()
    floatingPos.value = {
      x: Math.round(rect.left),
      y: Math.round(rect.bottom + 6),
      placement: 'bottom',
    }
  }
  popover.value = kind
  void nextTick(() => {
    updateFloatingPosition()
  })
}

function closePopover(focusEditor = false) {
  popover.value = null
  floatingAnchor.value = null
  subbarError.value = ''
  if (focusEditor && canMutate()) chain().run()
}

/**
 * Tiptap's editor is not a Vue reactive object, so the toolbar snapshots every
 * value it renders and replaces the snapshot when the editor transaction or
 * selection changes.
 */
function readSnapshot() {
  const editor = props.editor
  const textStyle = editor.getAttributes('textStyle')
  const highlightAttrs = editor.getAttributes('highlight')

  return {
    editable: editor.isEditable,
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    color: typeof textStyle.color === 'string' && textStyle.color ? textStyle.color : '',
    highlightColor:
      typeof highlightAttrs.color === 'string' && highlightAttrs.color
        ? highlightAttrs.color
        : '#fef08a',
    fontFamily: typeof textStyle.fontFamily === 'string' ? textStyle.fontFamily : '',
    fontSize: typeof textStyle.fontSize === 'string' ? textStyle.fontSize : '',
    active: {
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      strike: editor.isActive('strike'),
      code: editor.isActive('code'),
      subscript: editor.isActive('subscript'),
      superscript: editor.isActive('superscript'),
      highlight: editor.isActive('highlight'),
      heading1: editor.isActive('heading', { level: 1 }),
      heading2: editor.isActive('heading', { level: 2 }),
      heading3: editor.isActive('heading', { level: 3 }),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      taskList: editor.isActive('taskList'),
      blockquote: editor.isActive('blockquote'),
      codeBlock: editor.isActive('codeBlock'),
      link: editor.isActive('link'),
      table: editor.isActive('table'),
      alignLeft: editor.isActive({ textAlign: 'left' }),
      alignCenter: editor.isActive({ textAlign: 'center' }),
      alignRight: editor.isActive({ textAlign: 'right' }),
      alignJustify: editor.isActive({ textAlign: 'justify' }),
    },
  }
}

type ToolbarSnapshot = ReturnType<typeof readSnapshot>

function snapshotsEqual(a: ToolbarSnapshot, b: ToolbarSnapshot): boolean {
  if (
    a.editable !== b.editable ||
    a.canUndo !== b.canUndo ||
    a.canRedo !== b.canRedo ||
    a.color !== b.color ||
    a.highlightColor !== b.highlightColor ||
    a.fontFamily !== b.fontFamily ||
    a.fontSize !== b.fontSize
  ) {
    return false
  }
  const activeA = a.active
  const activeB = b.active
  for (const key of Object.keys(activeA) as (keyof ToolbarSnapshot['active'])[]) {
    if (activeA[key] !== activeB[key]) return false
  }
  return true
}

const snapshot = shallowRef(readSnapshot())

watch(
  () => snapshot.value.editable && !props.disabled,
  (canEdit) => {
    if (!canEdit) {
      closePopover(false)
      stopFormatPainter()
    }
  },
)

function refresh() {
  if (refreshScheduled || unmounted) return
  refreshScheduled = true
  queueMicrotask(() => {
    refreshScheduled = false
    if (unmounted || props.editor.isDestroyed) return
    const next = readSnapshot()
    if (!snapshotsEqual(snapshot.value, next)) {
      snapshot.value = next
    }
  })
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!popover.value) return
  const target = event.target as Node | null
  if (target && (toolbarRef.value?.contains(target) || floatingRef.value?.contains(target))) return
  closePopover(false)
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  let handled = false
  if (popover.value) {
    closePopover(false)
    handled = true
  }
  if (paintedMarks.value) {
    stopFormatPainter()
    handled = true
  }
  if (handled) {
    event.stopImmediatePropagation()
  }
}

function onViewportChange() {
  if (isFloatingPopover.value) updateFloatingPosition()
}

onMounted(() => {
  syncScopedTheme()
  props.editor.on('transaction', refresh)
  props.editor.on('selectionUpdate', refresh)
  props.editor.on('update', refresh)
  document.addEventListener('pointerdown', onDocumentPointerDown)
  window.addEventListener('keydown', onDocumentKeydown)
  window.addEventListener('resize', onViewportChange, { passive: true })
  window.addEventListener('scroll', onViewportChange, { capture: true, passive: true })
})

onBeforeUnmount(() => {
  unmounted = true
  if (popover.value !== null) {
    emit('popover-change', false)
  }
  for (const cleanup of Array.from(printCleanups)) cleanup()
  props.editor.off('transaction', refresh)
  props.editor.off('selectionUpdate', refresh)
  props.editor.off('update', refresh)
  stopFormatPainter()
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  window.removeEventListener('keydown', onDocumentKeydown)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})

function chain() {
  return props.editor.chain().focus()
}

function runTool(item: ToolbarItem) {
  if (!canMutate()) return
  if (popover.value && item.id !== popover.value) {
    closePopover(false)
  }
  item.action?.()
}

function toggleSubbar(next: SubbarKind) {
  if (!canMutate()) return
  subbarError.value = ''
  floatingAnchor.value = null
  popover.value = popover.value === next ? null : next
}

function focusTool(id: string) {
  activeToolId.value = id
  nextTick(() => {
    toolbarRef.value?.querySelector<HTMLElement>(`[data-tool-id="${id}"]`)?.focus()
  })
}

function onToolbarKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  if (
    !target?.classList.contains('w-tiptap-editor__tool') &&
    !target?.classList.contains('w-tiptap-editor__select-trigger') &&
    !target?.classList.contains('w-tiptap-editor__split-caret')
  ) {
    return
  }
  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return

  const enabled = flatItems.value.filter((item) => !item.disabled)
  if (!enabled.length) return

  event.preventDefault()
  const current = enabled.findIndex((item) => item.id === target.dataset.toolId)
  let next = 0

  if (event.key === 'End') {
    next = enabled.length - 1
  } else if (event.key === 'ArrowRight') {
    next = (current + 1 + enabled.length) % enabled.length
  } else if (event.key === 'ArrowLeft') {
    next = (current - 1 + enabled.length) % enabled.length
  }

  focusTool(enabled[next]!.id)
}

function toggleLink() {
  if (!canMutate()) return
  if (popover.value === 'link') {
    closePopover(false)
    return
  }

  subbarError.value = ''
  const isLink = props.editor.isActive('link')
  linkEditingExisting.value = isLink
  linkValue.value = isLink ? String(props.editor.getAttributes('link').href ?? '') : ''
  floatingAnchor.value = null
  popover.value = 'link'
  void nextTick(() => linkInput.value?.focus())
}

function normalizeHref(value: string): string {
  if (/^(\/(?!\/)|\.\/|\.\.\/|#)/.test(value)) return value
  if (value.startsWith('//')) return value
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value
  return `https://${value}`
}

function applyLink() {
  if (!canMutate()) return
  const value = linkValue.value.trim()
  if (value) {
    chain()
      .extendMarkRange('link')
      .setLink({ href: normalizeHref(value) })
      .run()
  } else {
    chain().extendMarkRange('link').unsetLink().run()
  }
  closePopover(false)
}

function removeLink() {
  if (!canMutate()) return
  chain().extendMarkRange('link').unsetLink().run()
  closePopover(false)
}

const TEXT_COLORS = [
  '#0f172a',
  '#475569',
  '#64748b',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0d9488',
  '#0284c7',
  '#2563eb',
  '#5a54f9',
  '#7c3aed',
  '#c026d3',
  '#e11d48',
] as const

const HIGHLIGHT_COLORS = [
  '#fef08a',
  '#fde68a',
  '#fed7aa',
  '#fecaca',
  '#fbcfe8',
  '#e9d5ff',
  '#ddd6fe',
  '#bfdbfe',
  '#bae6fd',
  '#a7f3d0',
  '#bbf7d0',
  '#e2e8f0',
] as const

const currentColor = computed(() => snapshot.value.color || '#0f172a')
const currentHighlightColor = computed(() => snapshot.value.highlightColor || '#fef08a')

function applyTextColor(value: string) {
  if (!canMutate()) return
  if (value) chain().setColor(value).run()
  else chain().unsetColor().run()
  closePopover(false)
}

function handleCustomColorInput(event: Event) {
  if (!canMutate()) return
  const value = (event.target as HTMLInputElement).value
  props.editor.chain().setColor(value).run()
}

function toggleHighlightQuick() {
  if (!canMutate()) return
  closePopover(false)
  chain().toggleHighlight().run()
}

function applyHighlightColor(value: string) {
  if (!canMutate()) return
  if (value) chain().setHighlight({ color: value }).run()
  else chain().unsetHighlight().run()
  closePopover(false)
}

const currentFontFamily = computed(() => snapshot.value.fontFamily)

const currentFontLabel = computed(() => {
  const match = TIPTAP_FONT_FAMILIES.find((font) => font.value === currentFontFamily.value)
  return match?.label ?? TIPTAP_FONT_FAMILIES[0]!.label
})

function selectFontFamily(value: string) {
  if (!canMutate()) return
  if (value) chain().setFontFamily(value).run()
  else chain().unsetFontFamily().run()
  closePopover(false)
}

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '36px'] as const

const currentFontSize = computed(() => snapshot.value.fontSize)

const currentFontSizeLabel = computed(() =>
  currentFontSize.value ? currentFontSize.value.replace('px', '') : props.labels.defaultSize,
)

function selectFontSize(value: string) {
  if (!canMutate()) return
  if (value) chain().setFontSize(value).run()
  else chain().unsetFontSize().run()
  closePopover(false)
}

const BLOCK_OPTIONS = [
  { value: 'paragraph', label: 'paragraph', previewClass: 'is-paragraph' },
  { value: '1', label: 'heading1', previewClass: 'is-h1' },
  { value: '2', label: 'heading2', previewClass: 'is-h2' },
  { value: '3', label: 'heading3', previewClass: 'is-h3' },
] as const

const currentBlock = computed(() => {
  const active = snapshot.value.active
  if (active.heading1) return '1'
  if (active.heading2) return '2'
  if (active.heading3) return '3'
  return 'paragraph'
})

const currentBlockLabel = computed(() => {
  const match = BLOCK_OPTIONS.find((item) => item.value === currentBlock.value)
  return match ? props.labels[match.label] : props.labels.paragraph
})

function selectBlock(value: string) {
  if (!canMutate()) return
  if (value === 'paragraph') {
    chain().setParagraph().run()
  } else {
    chain()
      .setHeading({ level: Number(value) as 1 | 2 | 3 })
      .run()
  }
  closePopover(false)
}

const TABLE_PICKER_ROWS = 8
const TABLE_PICKER_COLS = 8

const tablePickerRows = ref(0)
const tablePickerCols = ref(0)

const tablePickerCells = Array.from(
  { length: TABLE_PICKER_ROWS * TABLE_PICKER_COLS },
  (_, index) => ({
    row: Math.floor(index / TABLE_PICKER_COLS) + 1,
    col: (index % TABLE_PICKER_COLS) + 1,
  }),
)

const tableSizeLabel = computed(() => {
  const rows = tablePickerRows.value || 3
  const cols = tablePickerCols.value || 3
  return props.labels.tableSize.replace('{rows}', String(rows)).replace('{cols}', String(cols))
})

function previewTableSize(rows: number, cols: number) {
  tablePickerRows.value = rows
  tablePickerCols.value = cols
}

function insertTable(rows: number, cols: number) {
  if (!canMutate()) return
  chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()
  closePopover(false)
}

const EMOJIS = [
  '😀',
  '😄',
  '😁',
  '🙂',
  '😉',
  '😍',
  '🤔',
  '😎',
  '🥳',
  '😅',
  '😢',
  '😡',
  '👍',
  '👎',
  '👏',
  '🙏',
  '🤝',
  '👌',
  '💪',
  '🎉',
  '💡',
  '✅',
  '❌',
  '⚠️',
  '🔥',
  '✨',
  '❤️',
  '⭐',
  '📌',
  '🚀',
  '📎',
  '📝',
  '📅',
  '📊',
  '🔒',
  '🔍',
  '💬',
  '📢',
  '🎯',
  '🏆',
] as const

function insertEmoji(emoji: string) {
  if (!canMutate()) return
  chain().insertContent(emoji).run()
  closePopover(false)
}

const videoUrl = ref('')
const attachmentUrl = ref('')
const attachmentName = ref('')
const aiPrompt = ref('')

function toggleVideoForm() {
  if (!canMutate()) return
  if (popover.value === 'video') {
    closePopover(false)
    return
  }
  videoUrl.value = ''
  toggleSubbar('video')
  void nextTick(() => videoInput.value?.focus())
}

function applyVideo() {
  if (!canMutate()) return
  const value = videoUrl.value.trim()
  if (!value) {
    videoInput.value?.focus()
    return
  }
  const applied = chain().setVideo(normalizeHref(value)).run()
  if (!applied) {
    subbarError.value = '无效的视频地址'
    videoInput.value?.focus()
    return
  }
  closePopover(false)
}

function toggleAttachmentForm() {
  if (!canMutate()) return
  if (popover.value === 'attachment') {
    closePopover(false)
    return
  }
  attachmentUrl.value = ''
  attachmentName.value = ''
  toggleSubbar('attachment')
  void nextTick(() => attachmentInput.value?.focus())
}

function applyAttachment() {
  if (!canMutate()) return
  const href = attachmentUrl.value.trim()
  if (!href) {
    attachmentInput.value?.focus()
    return
  }
  const name = attachmentName.value.trim()
  const applied = chain()
    .setAttachment({ href: normalizeHref(href), name: name || undefined })
    .run()
  if (!applied) {
    subbarError.value = '无效的附件地址'
    attachmentInput.value?.focus()
    return
  }
  closePopover(false)
}

function toggleAiForm() {
  if (!canMutate()) return
  if (popover.value === 'ai') {
    closePopover(false)
    return
  }
  aiPrompt.value = ''
  toggleSubbar('ai')
  void nextTick(() => aiInput.value?.focus())
}

function applyAi() {
  if (!canMutate()) return
  const prompt = aiPrompt.value.trim()
  if (!prompt) {
    aiInput.value?.focus()
    return
  }
  emit('ai', { editor: props.editor, prompt })
  closePopover(false)
}

function clearAllFormatting() {
  if (!canMutate()) return
  chain()
    .unsetAllMarks()
    .clearNodes()
    .unsetTextAlign()
    .updateAttributes('paragraph', { indent: 0 })
    .updateAttributes('heading', { indent: 0 })
    .run()
}

const PRINT_FORBIDDEN_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'base',
  'link',
  'meta',
  'form',
  'noscript',
  'template',
  'svg',
  'math',
])

const UNSAFE_PRINT_STYLE_PATTERN = /url\s*\(|expression\s*\(|@import|javascript:/i

function sanitizePrintTree(root: Element) {
  const elements = Array.from(root.querySelectorAll('*'))
  for (const el of elements) {
    const tag = el.tagName.toLowerCase()
    if (PRINT_FORBIDDEN_TAGS.has(tag)) {
      el.remove()
      continue
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (
        name.startsWith('on') ||
        name === 'srcdoc' ||
        name === 'formaction' ||
        name === 'xlink:href'
      ) {
        el.removeAttribute(attr.name)
        continue
      }
      if (name === 'style' && UNSAFE_PRINT_STYLE_PATTERN.test(attr.value)) {
        el.removeAttribute(attr.name)
        continue
      }
      if (name === 'href' || name === 'src' || name === 'poster' || name === 'action') {
        let safe: string | null = null
        if (name === 'src' && tag === 'img') {
          safe = sanitizeImageUrl(attr.value)
        } else if (name === 'poster' && tag === 'video') {
          safe = sanitizeImageUrl(attr.value)
        } else if (name === 'src' && tag === 'video') {
          safe = sanitizeUrl(attr.value, { allowDataPrefix: 'data:video/' })
        } else if (name === 'href' && tag === 'a') {
          safe = sanitizeUrl(attr.value, { allowMailtoTel: true })
        } else {
          safe = sanitizeUrl(attr.value)
        }
        if (safe === null) {
          el.removeAttribute(attr.name)
        } else {
          el.setAttribute(attr.name, safe)
        }
      }
    }
  }
}

function printContent() {
  if (typeof document === 'undefined') return

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.setAttribute('sandbox', 'allow-modals allow-same-origin')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const frameDocument = iframe.contentDocument
  const frameWindow = iframe.contentWindow
  if (!frameDocument || !frameWindow) {
    iframe.remove()
    return
  }

  const parsed = new DOMParser().parseFromString(props.editor.getHTML(), 'text/html')
  sanitizePrintTree(parsed.body)

  const head = frameDocument.head
  head.textContent = ''
  const meta = frameDocument.createElement('meta')
  meta.setAttribute('charset', 'utf-8')
  const style = frameDocument.createElement('style')
  style.textContent = PRINT_STYLES
  head.append(meta, style)

  const body = frameDocument.body
  body.textContent = ''
  for (const node of Array.from(parsed.body.childNodes)) {
    body.appendChild(frameDocument.importNode(node, true))
  }

  let fallbackTimer: ReturnType<typeof setTimeout> | undefined
  let imgTimer: ReturnType<typeof setTimeout> | undefined
  let cleaned = false
  let printed = false

  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    if (fallbackTimer !== undefined) {
      clearTimeout(fallbackTimer)
      fallbackTimer = undefined
    }
    if (imgTimer !== undefined) {
      clearTimeout(imgTimer)
      imgTimer = undefined
    }
    frameWindow.removeEventListener('afterprint', cleanup)
    printCleanups.delete(cleanup)
    iframe.remove()
  }

  const triggerPrint = () => {
    if (cleaned || printed) return
    printed = true
    if (imgTimer !== undefined) {
      clearTimeout(imgTimer)
      imgTimer = undefined
    }
    fallbackTimer = setTimeout(cleanup, 60_000)
    frameWindow.focus()
    frameWindow.print()
  }

  printCleanups.add(cleanup)
  frameWindow.addEventListener('afterprint', cleanup, { once: true })

  const pendingImages = Array.from(frameDocument.images).filter((img) => !img.complete)
  if (pendingImages.length === 0) {
    triggerPrint()
    return
  }

  let remaining = pendingImages.length
  const onImageSettled = () => {
    remaining -= 1
    if (remaining <= 0) triggerPrint()
  }
  for (const img of pendingImages) {
    img.addEventListener('load', onImageSettled, { once: true })
    img.addEventListener('error', onImageSettled, { once: true })
  }
  imgTimer = setTimeout(triggerPrint, 2000)
}

const PRINT_STYLES = `
  body { margin: 0; padding: 24px; color: #0f172a; font: 14px/1.6 system-ui, sans-serif; }
  img, video { max-width: 100%; height: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 6px 8px; border: 1px solid #cbd5e1; vertical-align: top; }
  blockquote { margin: 0 0 12px; padding-left: 12px; border-left: 3px solid #cbd5e1; }
  pre { padding: 10px 12px; background: #f1f5f9; overflow-x: auto; }
  a { color: #5a54f9; }
`

interface PaintedMark {
  type: string
  attrs: Record<string, unknown>
}

const paintedMarks = shallowRef<PaintedMark[] | null>(null)
const painterActive = computed(() => paintedMarks.value !== null)
let painterSelection = { from: -1, to: -1 }
let painterPointerSelecting = false
let painterShiftSelecting = false
let painterDom: HTMLElement | null = null

function onPainterPointerDown() {
  painterPointerSelecting = true
}

function onPainterPointerUp() {
  if (!painterPointerSelecting) return
  painterPointerSelecting = false
  applyPaintedMarks()
}

function onPainterPointerCancel() {
  painterPointerSelecting = false
}

function onPainterKeydown(event: KeyboardEvent) {
  if (event.key === 'Shift') painterShiftSelecting = true
}

function onPainterKeyup(event: KeyboardEvent) {
  if (event.key === 'Shift') {
    painterShiftSelecting = false
    applyPaintedMarks()
  }
}

function onPainterSelectionUpdate() {
  if (painterPointerSelecting || painterShiftSelecting) return
  applyPaintedMarks()
}

function stopFormatPainter() {
  paintedMarks.value = null
  painterPointerSelecting = false
  painterShiftSelecting = false
  props.editor.off('selectionUpdate', onPainterSelectionUpdate)
  if (painterDom) {
    painterDom.removeEventListener('pointerdown', onPainterPointerDown)
    painterDom.removeEventListener('keydown', onPainterKeydown)
    painterDom.removeEventListener('keyup', onPainterKeyup)
    painterDom = null
  }
  window.removeEventListener('pointerup', onPainterPointerUp)
  window.removeEventListener('pointercancel', onPainterPointerCancel)
}

function applyPaintedMarks() {
  const marks = paintedMarks.value
  if (!marks) return
  if (!canMutate()) {
    stopFormatPainter()
    return
  }

  const { selection } = props.editor.state
  if (selection.empty) return
  if (selection.from === painterSelection.from && selection.to === painterSelection.to) return

  const editorChain = props.editor.chain().focus().unsetAllMarks()
  for (const mark of marks) editorChain.setMark(mark.type, mark.attrs)
  editorChain.run()
  stopFormatPainter()
}

function toggleFormatPainter() {
  if (!canMutate()) return
  if (paintedMarks.value) {
    stopFormatPainter()
    return
  }

  const { state } = props.editor
  paintedMarks.value = state.selection.$from.marks().map((mark) => ({
    type: mark.type.name,
    attrs: { ...mark.attrs },
  }))
  painterSelection = { from: state.selection.from, to: state.selection.to }
  painterDom = props.editor.isDestroyed ? null : (props.editor.view.dom as HTMLElement)
  props.editor.on('selectionUpdate', onPainterSelectionUpdate)
  if (painterDom) {
    painterDom.addEventListener('pointerdown', onPainterPointerDown)
    painterDom.addEventListener('keydown', onPainterKeydown)
    painterDom.addEventListener('keyup', onPainterKeyup)
  }
  window.addEventListener('pointerup', onPainterPointerUp)
  window.addEventListener('pointercancel', onPainterPointerCancel)
}

const groups = computed<ToolbarItem[][]>(() => {
  const { active: isActive, canUndo, canRedo, editable } = snapshot.value
  const enabled = editable && !props.disabled

  return [
    [
      {
        id: 'undo',
        label: props.labels.undo,
        icon: 'undo',
        disabled: !enabled || !canUndo,
        action: () => chain().undo().run(),
      },
      {
        id: 'redo',
        label: props.labels.redo,
        icon: 'redo',
        disabled: !enabled || !canRedo,
        action: () => chain().redo().run(),
      },
      {
        id: 'format-painter',
        label: props.labels.formatPainter,
        icon: 'format-painter',
        toggle: true,
        active: painterActive.value,
        disabled: !enabled,
        action: toggleFormatPainter,
      },
    ],
    [
      {
        id: 'block',
        label: props.labels.paragraphStyle,
        disabled: !enabled,
      },
      {
        id: 'font',
        label: props.labels.fontFamily,
        disabled: !enabled,
      },
      {
        id: 'size',
        label: props.labels.fontSize,
        disabled: !enabled,
      },
      {
        id: 'bold',
        label: props.labels.bold,
        text: 'B',
        textClass: 'is-bold',
        toggle: true,
        active: isActive.bold,
        disabled: !enabled,
        action: () => chain().toggleBold().run(),
      },
      {
        id: 'italic',
        label: props.labels.italic,
        text: 'I',
        textClass: 'is-italic',
        toggle: true,
        active: isActive.italic,
        disabled: !enabled,
        action: () => chain().toggleItalic().run(),
      },
      {
        id: 'underline',
        label: props.labels.underline,
        text: 'U',
        textClass: 'is-underline',
        toggle: true,
        active: isActive.underline,
        disabled: !enabled,
        action: () => chain().toggleUnderline().run(),
      },
      {
        id: 'strike',
        label: props.labels.strike,
        text: 'S',
        textClass: 'is-strike',
        toggle: true,
        active: isActive.strike,
        disabled: !enabled,
        action: () => chain().toggleStrike().run(),
      },
      {
        id: 'code',
        label: props.labels.code,
        text: '</>',
        textClass: 'is-code',
        toggle: true,
        active: isActive.code,
        disabled: !enabled,
        action: () => chain().toggleCode().run(),
      },
      {
        id: 'subscript',
        label: props.labels.subscript,
        text: 'X₂',
        textClass: 'is-subscript',
        toggle: true,
        active: isActive.subscript,
        disabled: !enabled,
        action: () => chain().toggleSubscript().run(),
      },
      {
        id: 'superscript',
        label: props.labels.superscript,
        text: 'X²',
        textClass: 'is-superscript',
        toggle: true,
        active: isActive.superscript,
        disabled: !enabled,
        action: () => chain().toggleSuperscript().run(),
      },
      {
        id: 'highlight',
        label: props.labels.highlight,
        icon: 'highlight',
        toggle: true,
        active: isActive.highlight,
        disabled: !enabled,
      },
      {
        id: 'color',
        label: props.labels.color,
        text: 'A',
        textClass: 'is-color',
        disabled: !enabled,
      },
    ],
    [
      {
        id: 'bullet-list',
        label: props.labels.bulletList,
        icon: 'bullet-list',
        toggle: true,
        active: isActive.bulletList,
        disabled: !enabled,
        action: () => chain().toggleBulletList().run(),
      },
      {
        id: 'ordered-list',
        label: props.labels.orderedList,
        icon: 'ordered-list',
        toggle: true,
        active: isActive.orderedList,
        disabled: !enabled,
        action: () => chain().toggleOrderedList().run(),
      },
      {
        id: 'task-list',
        label: props.labels.taskList,
        icon: 'task-list',
        toggle: true,
        active: isActive.taskList,
        disabled: !enabled,
        action: () => chain().toggleTaskList().run(),
      },
    ],
    [
      {
        id: 'blockquote',
        label: props.labels.blockquote,
        text: '“',
        textClass: 'is-quote',
        toggle: true,
        active: isActive.blockquote,
        disabled: !enabled,
        action: () => chain().toggleBlockquote().run(),
      },
      {
        id: 'code-block',
        label: props.labels.codeBlock,
        icon: 'code-block',
        toggle: true,
        active: isActive.codeBlock,
        disabled: !enabled,
        action: () => chain().toggleCodeBlock().run(),
      },
      {
        id: 'horizontal-rule',
        label: props.labels.horizontalRule,
        icon: 'horizontal-rule',
        disabled: !enabled,
        action: () => chain().setHorizontalRule().run(),
      },
    ],
    [
      {
        id: 'link',
        label: props.labels.link,
        icon: 'link',
        toggle: true,
        active: isActive.link || popover.value === 'link',
        disabled: !enabled,
        action: toggleLink,
      },
      {
        id: 'image',
        label: props.labels.image,
        icon: 'image',
        toggle: true,
        active: popover.value === 'image',
        disabled: !enabled,
        action: () => toggleSubbar('image'),
      },
      {
        id: 'video',
        label: props.labels.video,
        icon: 'video',
        toggle: true,
        active: popover.value === 'video',
        disabled: !enabled,
        action: toggleVideoForm,
      },
      {
        id: 'attachment',
        label: props.labels.attachment,
        icon: 'attachment',
        toggle: true,
        active: popover.value === 'attachment',
        disabled: !enabled,
        action: toggleAttachmentForm,
      },
      {
        id: 'table',
        label: props.labels.insertTable,
        icon: 'table',
        active: popover.value === 'table',
        disabled: !enabled,
      },
      {
        id: 'emoji',
        label: props.labels.emoji,
        icon: 'emoji',
        active: popover.value === 'emoji',
        disabled: !enabled,
      },
    ],
    [
      {
        id: 'outdent',
        label: props.labels.outdent,
        icon: 'outdent',
        disabled: !enabled,
        action: () => chain().decreaseIndent().run(),
      },
      {
        id: 'indent',
        label: props.labels.indent,
        icon: 'indent',
        disabled: !enabled,
        action: () => chain().increaseIndent().run(),
      },
      {
        id: 'align-left',
        label: props.labels.alignLeft,
        icon: 'align-left',
        toggle: true,
        active: isActive.alignLeft,
        disabled: !enabled,
        action: () => chain().setTextAlign('left').run(),
      },
      {
        id: 'align-center',
        label: props.labels.alignCenter,
        icon: 'align-center',
        toggle: true,
        active: isActive.alignCenter,
        disabled: !enabled,
        action: () => chain().setTextAlign('center').run(),
      },
      {
        id: 'align-right',
        label: props.labels.alignRight,
        icon: 'align-right',
        toggle: true,
        active: isActive.alignRight,
        disabled: !enabled,
        action: () => chain().setTextAlign('right').run(),
      },
      {
        id: 'align-justify',
        label: props.labels.alignJustify,
        icon: 'align-justify',
        toggle: true,
        active: isActive.alignJustify,
        disabled: !enabled,
        action: () => chain().setTextAlign('justify').run(),
      },
    ],
    [
      {
        id: 'preview',
        label: props.labels.preview,
        icon: 'preview',
        toggle: true,
        active: props.preview,
        disabled: !enabled,
        action: () => emit('toggle-preview'),
      },
      {
        id: 'print',
        label: props.labels.print,
        icon: 'print',
        disabled: !enabled,
        action: printContent,
      },
      ...(props.allowFullscreen
        ? [
            {
              id: 'fullscreen',
              label: props.fullscreen ? props.labels.exitFullscreen : props.labels.fullscreen,
              icon: props.fullscreen ? ('fullscreen-exit' as const) : ('fullscreen' as const),
              toggle: true,
              active: props.fullscreen,
              disabled: !enabled,
              action: () => emit('toggle-fullscreen'),
            },
          ]
        : []),
      {
        id: 'clear-formatting',
        label: props.labels.clearFormatting,
        icon: 'clear-formatting',
        disabled: !enabled,
        action: clearAllFormatting,
      },
      {
        id: 'ai',
        label: props.labels.ai,
        text: 'AI',
        textClass: 'is-ai',
        toggle: true,
        active: popover.value === 'ai',
        disabled: !enabled,
        action: toggleAiForm,
      },
    ],
  ]
})

const flatItems = computed(() =>
  groups.value
    .flat()
    .flatMap((item) =>
      item.id === 'highlight'
        ? [item, { id: 'highlight-color', label: `${item.label}颜色`, disabled: item.disabled }]
        : [item],
    ),
)

const tabbableId = computed(() => {
  const flat = flatItems.value
  if (flat.some((item) => item.id === activeToolId.value && !item.disabled)) {
    return activeToolId.value
  }
  return flat.find((item) => !item.disabled)?.id ?? flat[0]?.id ?? ''
})
</script>

<template>
  <div ref="toolbarRef" class="w-tiptap-editor__toolbar-wrap">
    <div
      class="w-tiptap-editor__toolbar"
      role="toolbar"
      :aria-label="labels.toolbar"
      @keydown="onToolbarKeydown"
    >
      <div v-for="(group, index) in groups" :key="index" class="w-tiptap-editor__group">
        <template v-for="item in group" :key="item.id">
          <button
            v-if="item.id === 'block'"
            type="button"
            class="w-tiptap-editor__select-trigger w-tiptap-editor__block-trigger"
            :class="{ 'is-open': popover === 'block' }"
            data-tool-id="block"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            aria-haspopup="listbox"
            :aria-expanded="popover === 'block'"
            v-tooltip="popover ? '' : item.label"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="openFloating('block', 'block')"
          >
            <span class="w-tiptap-editor__select-label">{{ currentBlockLabel }}</span>
            <ToolbarIcon name="chevron-down" class="w-tiptap-editor__select-caret" />
          </button>

          <button
            v-else-if="item.id === 'font'"
            type="button"
            class="w-tiptap-editor__select-trigger w-tiptap-editor__font-trigger"
            :class="{ 'is-open': popover === 'font' }"
            data-tool-id="font"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            aria-haspopup="listbox"
            :aria-expanded="popover === 'font'"
            v-tooltip="popover ? '' : item.label"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="openFloating('font', 'font')"
          >
            <span class="w-tiptap-editor__select-label">{{ currentFontLabel }}</span>
            <ToolbarIcon name="chevron-down" class="w-tiptap-editor__select-caret" />
          </button>

          <button
            v-else-if="item.id === 'size'"
            type="button"
            class="w-tiptap-editor__select-trigger w-tiptap-editor__size-trigger"
            :class="{ 'is-open': popover === 'size' }"
            data-tool-id="size"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            aria-haspopup="listbox"
            :aria-expanded="popover === 'size'"
            v-tooltip="popover ? '' : item.label"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="openFloating('size', 'size')"
          >
            <span class="w-tiptap-editor__select-label">{{ currentFontSizeLabel }}</span>
            <ToolbarIcon name="chevron-down" class="w-tiptap-editor__select-caret" />
          </button>

          <span v-else-if="item.id === 'highlight'" class="w-tiptap-editor__split-tool">
            <button
              type="button"
              class="w-tiptap-editor__tool w-tiptap-editor__split-main"
              :class="{ 'is-active': item.active }"
              data-tool-id="highlight"
              :tabindex="item.id === tabbableId ? 0 : -1"
              :aria-label="item.label"
              :aria-pressed="item.active"
              v-tooltip="popover ? '' : item.label"
              :disabled="item.disabled"
              @focus="activeToolId = item.id"
              @click="toggleHighlightQuick"
            >
              <span
                class="w-tiptap-editor__highlight-swatch"
                :style="{ '--w-tiptap-editor-current-highlight': currentHighlightColor }"
              >
                <ToolbarIcon name="highlight" />
              </span>
            </button>
            <button
              type="button"
              class="w-tiptap-editor__split-caret"
              :class="{ 'is-open': popover === 'highlight' }"
              data-tool-id="highlight-color"
              :aria-label="`${item.label}颜色`"
              aria-haspopup="true"
              :aria-expanded="popover === 'highlight'"
              :tabindex="tabbableId === 'highlight-color' ? 0 : -1"
              :disabled="item.disabled"
              @focus="activeToolId = 'highlight-color'"
              @click="openFloating('highlight', 'highlight')"
            >
              <ToolbarIcon name="chevron-down" class="w-tiptap-editor__select-caret" />
            </button>
          </span>

          <button
            v-else-if="item.id === 'color'"
            type="button"
            class="w-tiptap-editor__tool"
            :class="{ 'is-active': popover === 'color' }"
            data-tool-id="color"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            aria-haspopup="true"
            :aria-expanded="popover === 'color'"
            v-tooltip="popover ? '' : item.label"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="openFloating('color', 'color')"
          >
            <span
              class="w-tiptap-editor__glyph w-tiptap-editor__color-glyph"
              :style="
                snapshot.color ? { '--w-tiptap-editor-current-color': snapshot.color } : undefined
              "
              aria-hidden="true"
            >
              {{ item.text }}
            </span>
          </button>

          <button
            v-else-if="item.id === 'table'"
            type="button"
            class="w-tiptap-editor__tool"
            :class="{ 'is-active': popover === 'table' }"
            data-tool-id="table"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            v-tooltip="popover ? '' : item.label"
            aria-haspopup="true"
            :aria-expanded="popover === 'table'"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="openFloating('table', 'table')"
          >
            <ToolbarIcon name="table" />
          </button>

          <button
            v-else-if="item.id === 'emoji'"
            type="button"
            class="w-tiptap-editor__tool"
            :class="{ 'is-active': popover === 'emoji' }"
            data-tool-id="emoji"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            v-tooltip="popover ? '' : item.label"
            aria-haspopup="true"
            :aria-expanded="popover === 'emoji'"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="openFloating('emoji', 'emoji')"
          >
            <ToolbarIcon name="emoji" />
          </button>

          <button
            v-else
            type="button"
            class="w-tiptap-editor__tool"
            :class="[item.textClass, { 'is-active': item.active }]"
            :data-tool-id="item.id"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            v-tooltip="popover ? '' : item.label"
            :aria-pressed="item.toggle ? item.active : undefined"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="runTool(item)"
          >
            <ToolbarIcon v-if="item.icon" :name="item.icon" />
            <span v-else class="w-tiptap-editor__glyph" aria-hidden="true">{{ item.text }}</span>
          </button>
        </template>
      </div>
    </div>

    <!-- In-flow collapsible sub-toolbar panels so forms never obscure editor content. -->
    <form
      v-if="popover === 'link'"
      class="w-tiptap-editor__link-form w-tiptap-editor__subbar"
      @submit.prevent="applyLink"
    >
      <input
        ref="linkInput"
        v-model="linkValue"
        class="w-tiptap-editor__link-input"
        type="text"
        inputmode="url"
        :placeholder="labels.linkPlaceholder"
        :aria-label="labels.linkPlaceholder"
        @keydown.esc.prevent.stop="closePopover(true)"
      />
      <button type="submit" class="w-tiptap-editor__link-action is-primary">
        {{ labels.linkApply }}
      </button>
      <button
        v-if="linkEditingExisting"
        type="button"
        class="w-tiptap-editor__link-action is-danger"
        @click="removeLink"
      >
        {{ labels.linkRemove }}
      </button>
      <button
        type="button"
        class="w-tiptap-editor__link-action"
        :aria-label="labels.linkCancel"
        @click="closePopover(true)"
      >
        {{ labels.linkCancel }}
      </button>
    </form>

    <form
      v-else-if="popover === 'video'"
      class="w-tiptap-editor__link-form w-tiptap-editor__subbar"
      @submit.prevent="applyVideo"
    >
      <input
        ref="videoInput"
        v-model="videoUrl"
        class="w-tiptap-editor__link-input"
        type="text"
        inputmode="url"
        :placeholder="labels.videoPlaceholder"
        :aria-label="labels.videoPlaceholder"
        @input="subbarError = ''"
        @keydown.esc.prevent.stop="closePopover(true)"
      />
      <button type="submit" class="w-tiptap-editor__link-action is-primary">
        {{ labels.videoApply }}
      </button>
      <button
        type="button"
        class="w-tiptap-editor__link-action"
        :aria-label="labels.videoCancel"
        @click="closePopover(true)"
      >
        {{ labels.videoCancel }}
      </button>
      <p v-if="subbarError" class="w-tiptap-editor__error" role="alert">{{ subbarError }}</p>
    </form>

    <form
      v-else-if="popover === 'attachment'"
      class="w-tiptap-editor__link-form w-tiptap-editor__subbar"
      @submit.prevent="applyAttachment"
    >
      <input
        ref="attachmentInput"
        v-model="attachmentUrl"
        class="w-tiptap-editor__link-input"
        type="text"
        inputmode="url"
        :placeholder="labels.attachmentUrlPlaceholder"
        :aria-label="labels.attachmentUrlPlaceholder"
        @input="subbarError = ''"
        @keydown.esc.prevent.stop="closePopover(true)"
      />
      <input
        v-model="attachmentName"
        class="w-tiptap-editor__link-input"
        type="text"
        :placeholder="labels.attachmentNamePlaceholder"
        :aria-label="labels.attachmentNamePlaceholder"
        @keydown.esc.prevent.stop="closePopover(true)"
      />
      <button type="submit" class="w-tiptap-editor__link-action is-primary">
        {{ labels.attachmentApply }}
      </button>
      <button
        type="button"
        class="w-tiptap-editor__link-action"
        :aria-label="labels.attachmentCancel"
        @click="closePopover(true)"
      >
        {{ labels.attachmentCancel }}
      </button>
      <p v-if="subbarError" class="w-tiptap-editor__error" role="alert">{{ subbarError }}</p>
    </form>

    <form
      v-else-if="popover === 'ai'"
      class="w-tiptap-editor__link-form w-tiptap-editor__subbar"
      @submit.prevent="applyAi"
    >
      <input
        ref="aiInput"
        v-model="aiPrompt"
        class="w-tiptap-editor__link-input"
        type="text"
        :placeholder="labels.aiPlaceholder"
        :aria-label="labels.aiPlaceholder"
        @keydown.esc.prevent.stop="closePopover(true)"
      />
      <button type="submit" class="w-tiptap-editor__link-action is-primary">
        {{ labels.aiApply }}
      </button>
      <button
        type="button"
        class="w-tiptap-editor__link-action"
        :aria-label="labels.aiCancel"
        @click="closePopover(true)"
      >
        {{ labels.aiCancel }}
      </button>
    </form>

    <ImageForm
      v-else-if="popover === 'image'"
      :editor="editor"
      :labels="labels"
      :upload-image="uploadImage"
      :accept="imageAccept"
      @close="closePopover(true)"
      @error="handleImageError"
    />

    <!-- Teleported floating dropdowns & pickers so overflow:hidden never clips them. -->
    <Teleport to="body">
      <div
        v-if="isFloatingPopover"
        ref="floatingRef"
        class="w-tiptap-editor__floating"
        :data-w-theme="scopedTheme"
        :data-placement="floatingPos.placement"
        :style="{ left: `${floatingPos.x}px`, top: `${floatingPos.y}px` }"
        @mousedown.prevent
      >
        <div
          v-if="popover === 'block'"
          class="w-tiptap-editor__dropdown-list"
          role="listbox"
          :aria-label="labels.paragraphStyle"
        >
          <button
            v-for="option in BLOCK_OPTIONS"
            :key="option.value"
            type="button"
            role="option"
            class="w-tiptap-editor__dropdown-item"
            :class="[option.previewClass, { 'is-selected': currentBlock === option.value }]"
            :aria-selected="currentBlock === option.value"
            :data-option-value="option.value"
            @click="selectBlock(option.value)"
          >
            <span>{{ labels[option.label] }}</span>
            <ToolbarIcon
              v-if="currentBlock === option.value"
              name="check"
              class="w-tiptap-editor__dropdown-check"
            />
          </button>
        </div>

        <div
          v-else-if="popover === 'font'"
          class="w-tiptap-editor__dropdown-list w-tiptap-editor__dropdown-list--font"
          role="listbox"
          :aria-label="labels.fontFamily"
        >
          <button
            v-for="font in TIPTAP_FONT_FAMILIES"
            :key="font.label"
            type="button"
            role="option"
            class="w-tiptap-editor__dropdown-item"
            :class="{ 'is-selected': currentFontFamily === font.value }"
            :aria-selected="currentFontFamily === font.value"
            :data-option-value="font.value"
            :style="font.value ? { fontFamily: font.value } : undefined"
            @click="selectFontFamily(font.value)"
          >
            <span>{{ font.label }}</span>
            <ToolbarIcon
              v-if="currentFontFamily === font.value"
              name="check"
              class="w-tiptap-editor__dropdown-check"
            />
          </button>
        </div>

        <div
          v-else-if="popover === 'size'"
          class="w-tiptap-editor__dropdown-list w-tiptap-editor__dropdown-list--size"
          role="listbox"
          :aria-label="labels.fontSize"
        >
          <button
            type="button"
            role="option"
            class="w-tiptap-editor__dropdown-item"
            :class="{ 'is-selected': currentFontSize === '' }"
            :aria-selected="currentFontSize === ''"
            data-option-value=""
            @click="selectFontSize('')"
          >
            <span>{{ labels.defaultSize }}</span>
            <ToolbarIcon
              v-if="currentFontSize === ''"
              name="check"
              class="w-tiptap-editor__dropdown-check"
            />
          </button>
          <button
            v-for="size in FONT_SIZES"
            :key="size"
            type="button"
            role="option"
            class="w-tiptap-editor__dropdown-item"
            :class="{ 'is-selected': currentFontSize === size }"
            :aria-selected="currentFontSize === size"
            :data-option-value="size"
            @click="selectFontSize(size)"
          >
            <span class="is-tabular">{{ size.replace('px', '') }} px</span>
            <ToolbarIcon
              v-if="currentFontSize === size"
              name="check"
              class="w-tiptap-editor__dropdown-check"
            />
          </button>
        </div>

        <div
          v-else-if="popover === 'color'"
          class="w-tiptap-editor__color-panel"
          role="group"
          :aria-label="labels.color"
        >
          <div class="w-tiptap-editor__color-grid">
            <button
              v-for="swatch in TEXT_COLORS"
              :key="swatch"
              type="button"
              class="w-tiptap-editor__color-swatch"
              :class="{ 'is-selected': snapshot.color.toLowerCase() === swatch }"
              :style="{ background: swatch }"
              :aria-label="swatch"
              @click="applyTextColor(swatch)"
            />
          </div>
          <div class="w-tiptap-editor__color-actions">
            <button type="button" class="w-tiptap-editor__color-action" @click="applyTextColor('')">
              {{ labels.colorReset }}
            </button>
            <button
              type="button"
              class="w-tiptap-editor__color-action"
              @click="customColorInput?.click()"
            >
              {{ labels.colorCustom }}
            </button>
            <input
              ref="customColorInput"
              class="w-tiptap-editor__color-input"
              type="color"
              tabindex="-1"
              aria-hidden="true"
              :value="currentColor"
              @input="handleCustomColorInput"
            />
          </div>
        </div>

        <div
          v-else-if="popover === 'highlight'"
          class="w-tiptap-editor__color-panel"
          role="group"
          :aria-label="labels.highlight"
        >
          <div class="w-tiptap-editor__color-grid w-tiptap-editor__color-grid--highlight">
            <button
              v-for="swatch in HIGHLIGHT_COLORS"
              :key="swatch"
              type="button"
              class="w-tiptap-editor__color-swatch"
              :class="{
                'is-selected': snapshot.active.highlight && currentHighlightColor === swatch,
              }"
              :style="{ background: swatch }"
              :aria-label="swatch"
              @click="applyHighlightColor(swatch)"
            />
          </div>
          <div class="w-tiptap-editor__color-actions">
            <button
              type="button"
              class="w-tiptap-editor__color-action"
              @click="applyHighlightColor('')"
            >
              {{ labels.highlightReset }}
            </button>
          </div>
        </div>

        <div
          v-else-if="popover === 'table'"
          class="w-tiptap-editor__table-picker"
          role="group"
          :aria-label="labels.insertTablePanel"
        >
          <div class="w-tiptap-editor__table-picker-head">
            <span>{{ labels.insertTablePanel }}</span>
            <span class="w-tiptap-editor__table-picker-size">{{ tableSizeLabel }}</span>
          </div>
          <div class="w-tiptap-editor__table-picker-grid">
            <button
              v-for="cell in tablePickerCells"
              :key="`${cell.row}-${cell.col}`"
              type="button"
              class="w-tiptap-editor__table-picker-cell"
              :class="{
                'is-active': cell.row <= tablePickerRows && cell.col <= tablePickerCols,
              }"
              :data-rows="cell.row"
              :data-cols="cell.col"
              :aria-label="`${cell.row} × ${cell.col}`"
              @pointerenter="previewTableSize(cell.row, cell.col)"
              @focus="previewTableSize(cell.row, cell.col)"
              @click="insertTable(cell.row, cell.col)"
            />
          </div>
        </div>

        <div
          v-else-if="popover === 'emoji'"
          class="w-tiptap-editor__emoji-panel"
          role="group"
          :aria-label="labels.emoji"
        >
          <button
            v-for="emoji in EMOJIS"
            :key="emoji"
            type="button"
            class="w-tiptap-editor__emoji"
            :aria-label="emoji"
            @click="insertEmoji(emoji)"
          >
            {{ emoji }}
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
