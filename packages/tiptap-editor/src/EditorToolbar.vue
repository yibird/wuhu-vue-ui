<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { vTooltip } from '@wuhu-vue-ui/tooltip'
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue'
import ToolbarIcon from './ToolbarIcon.vue'
import { resolveScopedTheme } from './floating'
import { TIPTAP_FONT_FAMILIES } from './fonts'
import type { ToolbarIconName } from './icons'
import { resolveActiveTools } from './tools'
import type { TiptapEditorImageUpload, TiptapEditorLabels, TiptapEditorToolId } from './types'

const ImageForm = defineAsyncComponent(() => import('./ImageForm.vue'))
const ToolbarFloatingPopover = defineAsyncComponent(() => import('./ToolbarFloatingPopover.vue'))

const props = defineProps<{
  editor: Editor
  labels: TiptapEditorLabels
  tools?: readonly TiptapEditorToolId[]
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
const floatingKind = computed<FloatingKind | null>(() =>
  FLOATING_KINDS.has(popover.value) ? (popover.value as FloatingKind) : null,
)
const isFloatingPopover = computed(() => floatingKind.value !== null)
const floatingPopoverRef = ref<{ updatePosition: () => void } | null>(null)
const floatingAnchor = shallowRef<HTMLElement | null>(null)
const scopedTheme = ref<'dark' | 'light' | undefined>(undefined)

const linkValue = ref('')
const linkEditingExisting = ref(false)
const subbarError = ref('')
const linkInput = ref<HTMLInputElement>()
const videoInput = ref<HTMLInputElement>()
const attachmentInput = ref<HTMLInputElement>()
const aiInput = ref<HTMLInputElement>()
const toolbarRef = ref<HTMLElement>()
const activeToolId = ref('')
let refreshScheduled = false
let unmounted = false
let viewportFrame = 0
let viewportListenersAttached = false
const printCleanups = new Set<() => void>()

watch(popover, (next) => {
  emit('popover-change', next !== null)
})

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
  popover.value = kind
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
  if (target) {
    if (toolbarRef.value?.contains(target)) return
    const element = target instanceof Element ? target : target.parentElement
    if (element?.closest('.w-tiptap-editor__floating')) return
  }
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

function cancelViewportFrame() {
  if (viewportFrame && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(viewportFrame)
  }
  viewportFrame = 0
}

function onViewportChange() {
  if (!isFloatingPopover.value || viewportFrame) return
  if (typeof requestAnimationFrame !== 'function') {
    floatingPopoverRef.value?.updatePosition()
    return
  }
  viewportFrame = requestAnimationFrame(() => {
    viewportFrame = 0
    if (unmounted || !isFloatingPopover.value) return
    floatingPopoverRef.value?.updatePosition()
  })
}

function attachViewportListeners() {
  if (viewportListenersAttached || typeof window === 'undefined') return
  viewportListenersAttached = true
  window.addEventListener('resize', onViewportChange, { passive: true })
  window.addEventListener('scroll', onViewportChange, { capture: true, passive: true })
}

function detachViewportListeners() {
  cancelViewportFrame()
  if (!viewportListenersAttached || typeof window === 'undefined') return
  viewportListenersAttached = false
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
}

watch(isFloatingPopover, (open) => {
  if (open) attachViewportListeners()
  else detachViewportListeners()
})

onMounted(() => {
  syncScopedTheme()
  props.editor.on('transaction', refresh)
  props.editor.on('selectionUpdate', refresh)
  props.editor.on('update', refresh)
  document.addEventListener('pointerdown', onDocumentPointerDown)
  window.addEventListener('keydown', onDocumentKeydown)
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
  detachViewportListeners()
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
    !target?.classList.contains('w-tiptap-editor__select-trigger')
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

const currentHighlightColor = computed(() => snapshot.value.highlightColor || '#fef08a')

function applyTextColor(value: string) {
  if (!canMutate()) return
  if (value) chain().setColor(value).run()
  else chain().unsetColor().run()
  closePopover(false)
}

function handleCustomColorInput(value: string) {
  if (!canMutate()) return
  props.editor.chain().setColor(value).run()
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

const currentBlock = computed(() => {
  const active = snapshot.value.active
  if (active.heading1) return '1'
  if (active.heading2) return '2'
  if (active.heading3) return '3'
  return 'paragraph'
})

const currentBlockLabel = computed(() => {
  if (currentBlock.value === '1') return props.labels.heading1
  if (currentBlock.value === '2') return props.labels.heading2
  if (currentBlock.value === '3') return props.labels.heading3
  return props.labels.paragraph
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

function insertTable(rows: number, cols: number) {
  if (!canMutate()) return
  chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()
  closePopover(false)
}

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

function hasExtension(name: string): boolean {
  return props.editor.extensionManager.extensions.some((extension) => extension.name === name)
}

function clearAllFormatting() {
  if (!canMutate()) return
  const editorChain = chain().unsetAllMarks().clearNodes()
  if (hasExtension('textAlign')) editorChain.unsetTextAlign()
  if (hasExtension('indent')) {
    editorChain.updateAttributes('paragraph', { indent: 0 })
    editorChain.updateAttributes('heading', { indent: 0 })
  }
  editorChain.run()
}

async function printContent() {
  if (typeof document === 'undefined') return
  const { printEditorContent } = await import('./print')
  if (unmounted || props.editor.isDestroyed) return
  printEditorContent(props.editor.getHTML(), (cleanup) => {
    printCleanups.add(cleanup)
    return () => {
      printCleanups.delete(cleanup)
    }
  })
}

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

  const primary: ToolbarItem[] = [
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
      id: 'bold',
      label: props.labels.bold,
      icon: 'bold',
      toggle: true,
      active: isActive.bold,
      disabled: !enabled,
      action: () => chain().toggleBold().run(),
    },
    {
      id: 'italic',
      label: props.labels.italic,
      icon: 'italic',
      toggle: true,
      active: isActive.italic,
      disabled: !enabled,
      action: () => chain().toggleItalic().run(),
    },
    {
      id: 'underline',
      label: props.labels.underline,
      icon: 'underline',
      toggle: true,
      active: isActive.underline,
      disabled: !enabled,
      action: () => chain().toggleUnderline().run(),
    },
    {
      id: 'strike',
      label: props.labels.strike,
      icon: 'strike',
      toggle: true,
      active: isActive.strike,
      disabled: !enabled,
      action: () => chain().toggleStrike().run(),
    },
    {
      id: 'code',
      label: props.labels.code,
      icon: 'code',
      toggle: true,
      active: isActive.code,
      disabled: !enabled,
      action: () => chain().toggleCode().run(),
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
    ...([1, 2, 3] as const).map((level) => {
      const id = `heading${level}` as const
      return {
        id,
        label: props.labels[id],
        icon: id,
        toggle: true,
        active: isActive[id],
        disabled: !enabled,
        action: () => chain().toggleHeading({ level }).run(),
      }
    }),
    {
      id: 'horizontal-rule',
      label: props.labels.horizontalRule,
      icon: 'horizontal-rule',
      disabled: !enabled,
      action: () => chain().setHorizontalRule().run(),
    },
    {
      id: 'blockquote',
      label: props.labels.blockquote,
      icon: 'blockquote',
      toggle: true,
      active: isActive.blockquote,
      disabled: !enabled,
      action: () => chain().toggleBlockquote().run(),
    },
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
    {
      id: 'indent',
      label: props.labels.indent,
      icon: 'indent',
      disabled: !enabled,
      action: () => chain().increaseIndent().run(),
    },
    {
      id: 'outdent',
      label: props.labels.outdent,
      icon: 'outdent',
      disabled: !enabled,
      action: () => chain().decreaseIndent().run(),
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
  ]

  const secondary: ToolbarItem[] = [
    { id: 'block', label: props.labels.paragraphStyle, disabled: !enabled },
    { id: 'font', label: props.labels.fontFamily, disabled: !enabled },
    { id: 'size', label: props.labels.fontSize, disabled: !enabled },
    {
      id: 'format-painter',
      label: props.labels.formatPainter,
      icon: 'format-painter',
      toggle: true,
      active: painterActive.value,
      disabled: !enabled,
      action: toggleFormatPainter,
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
  ]
  const allItems: ToolbarItem[] = [...primary, ...secondary]
  const byId = new Map<TiptapEditorToolId, ToolbarItem>(
    allItems.map((item) => [item.id as TiptapEditorToolId, item]),
  )
  const visible = activeToolIds.value
    .map((id) => byId.get(id))
    .filter((item): item is ToolbarItem => item !== undefined)
  return visible.length > 0 ? [visible] : []
})

const TOOL_REQUIRED_EXTENSION: Partial<Record<TiptapEditorToolId, string>> = {
  'align-left': 'textAlign',
  'align-center': 'textAlign',
  'align-right': 'textAlign',
  'align-justify': 'textAlign',
  font: 'fontFamily',
  size: 'fontSize',
  color: 'color',
  highlight: 'highlight',
  image: 'image',
  table: 'table',
  'task-list': 'taskList',
  subscript: 'subscript',
  superscript: 'superscript',
  indent: 'indent',
  outdent: 'indent',
  video: 'video',
  attachment: 'attachment',
}

const activeToolIds = computed(() =>
  resolveActiveTools(props.tools, props.allowFullscreen ?? true).filter((id) => {
    const required = TOOL_REQUIRED_EXTENSION[id]
    return !required || hasExtension(required)
  }),
)

watch(activeToolIds, (ids) => {
  if (popover.value && !ids.includes(popover.value as TiptapEditorToolId)) {
    closePopover(false)
  }
})

const flatItems = computed(() => groups.value.flat())

const tabbableId = computed(() => {
  const flat = flatItems.value
  if (flat.some((item) => item.id === activeToolId.value && !item.disabled)) {
    return activeToolId.value
  }
  return flat.find((item) => !item.disabled)?.id ?? flat[0]?.id ?? ''
})
</script>

<template>
  <div v-if="flatItems.length > 0" ref="toolbarRef" class="w-tiptap-editor__toolbar-wrap">
    <div
      class="w-tiptap-editor__toolbar"
      role="toolbar"
      :aria-label="labels.toolbar"
      @keydown="onToolbarKeydown"
    >
      <div
        v-for="(group, index) in groups"
        :key="index"
        class="w-tiptap-editor__group"
        role="group"
        :aria-label="labels.toolbar"
      >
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

          <button
            v-else-if="item.id === 'highlight'"
            type="button"
            class="w-tiptap-editor__tool"
            :class="{ 'is-active': item.active || popover === 'highlight' }"
            data-tool-id="highlight"
            :tabindex="item.id === tabbableId ? 0 : -1"
            :aria-label="item.label"
            aria-haspopup="true"
            :aria-expanded="popover === 'highlight'"
            v-tooltip="popover ? '' : item.label"
            :disabled="item.disabled"
            @focus="activeToolId = item.id"
            @click="openFloating('highlight', 'highlight')"
          >
            <span
              class="w-tiptap-editor__highlight-swatch"
              :style="{ '--w-tiptap-editor-current-highlight': currentHighlightColor }"
            >
              <ToolbarIcon name="highlight" />
            </span>
          </button>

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

    <!-- Teleported floating dropdowns & pickers loaded lazily so overflow:hidden never clips them. -->
    <ToolbarFloatingPopover
      v-if="floatingKind"
      ref="floatingPopoverRef"
      :kind="floatingKind"
      :anchor="floatingAnchor"
      :scoped-theme="scopedTheme"
      :labels="labels"
      :current-block="currentBlock"
      :current-font-family="currentFontFamily"
      :current-font-size="currentFontSize"
      :color="snapshot.color"
      :highlight-color="currentHighlightColor"
      :highlight-active="snapshot.active.highlight"
      @select-block="selectBlock"
      @select-font="selectFontFamily"
      @select-size="selectFontSize"
      @select-color="applyTextColor"
      @input-color="handleCustomColorInput"
      @select-highlight="applyHighlightColor"
      @insert-table="insertTable"
      @insert-emoji="insertEmoji"
    />
  </div>
</template>
