<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { editor as MonacoEditor, IDisposable } from 'monaco-editor'
import type {
  CodeEditorErrorSlotProps,
  CodeEditorExpose,
  CodeEditorLabels,
  CodeEditorModel,
  CodeEditorProps,
} from './types'

const props = withDefaults(defineProps<CodeEditorProps>(), {
  value: '',
  language: 'plaintext',
  theme: 'vs',
  readOnly: false,
  disabled: false,
  height: '320px',
  width: '100%',
  options: () => ({}),
  automaticLayout: true,
  loadingText: '编辑器加载中…',
  labels: () => ({}),
})

const labels = computed<CodeEditorLabels>(() => ({
  loading: props.loadingText,
  error: '编辑器加载失败',
  retry: '重试',
  ...props.labels,
}))

const emit = defineEmits<{
  'update:value': [value: string]
  change: [value: string]
  ready: [editor: MonacoEditor.IStandaloneCodeEditor]
  error: [error: Error]
  focus: []
  blur: []
}>()

defineSlots<{
  loading?: () => unknown
  error?: (props: CodeEditorErrorSlotProps) => unknown
}>()

type MonacoApi = typeof import('monaco-editor')

const rootRef = shallowRef<HTMLElement>()
const containerRef = shallowRef<HTMLElement>()
const editor = shallowRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
const model = shallowRef<CodeEditorModel | null>(null)
const loading = ref(true)
const loadError = shallowRef<Error | null>(null)

let monacoApi: MonacoApi | null = null
let disposables: IDisposable[] = []
let createdModel = false
let syncingFromProps = false
let destroyed = false
let loadToken = 0

const readOnlyState = computed(() => props.readOnly || props.disabled)

const rootClasses = computed(() => ({
  'is-loading': loading.value,
  'is-error': loadError.value !== null,
  'is-ready': editor.value !== null,
  'is-disabled': props.disabled,
}))

const rootStyle = computed(() => ({
  width: toCssSize(props.width),
  height: toCssSize(props.height),
}))

const errorMessage = computed(() => loadError.value?.message || labels.value.error)

let themeOverride: string | null = null

function toCssSize(value: string | number): string {
  return typeof value === 'number' ? `${value}px` : value
}

/**
 * Resolve the `auto` theme from the app's explicit `data-w-theme` attribute or,
 * when it is absent, from the OS colour scheme. Any other value is a Monaco
 * theme identifier and is forwarded unchanged.
 */
function resolveTheme(theme: string): string {
  if (theme !== 'auto') return theme

  if (typeof document !== 'undefined') {
    const scoped = rootRef.value?.closest('[data-w-theme]')?.getAttribute('data-w-theme')
    const explicit = scoped ?? document.documentElement.getAttribute('data-w-theme')
    if (explicit === 'dark') return 'vs-dark'
    if (explicit === 'light') return 'vs'
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'vs-dark' : 'vs'
  }

  return 'vs'
}

function resolvedTheme(): string {
  return themeOverride ?? resolveTheme(props.theme)
}

function applyTheme() {
  monacoApi?.editor.setTheme(resolvedTheme())
}

let themeObserver: MutationObserver | null = null
let colorSchemeQuery: MediaQueryList | null = null

function handleSystemThemeChange() {
  if (props.theme === 'auto' && themeOverride === null) applyTheme()
}

function stopThemeObservers() {
  themeObserver?.disconnect()
  themeObserver = null
  colorSchemeQuery?.removeEventListener?.('change', handleSystemThemeChange)
  colorSchemeQuery = null
}

function syncThemeObservers() {
  stopThemeObservers()
  if (props.theme !== 'auto' || typeof window === 'undefined') return

  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    themeObserver = new MutationObserver(handleSystemThemeChange)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-w-theme'],
    })
    const scoped = rootRef.value?.closest('[data-w-theme]')
    if (scoped && scoped !== document.documentElement) {
      themeObserver.observe(scoped, {
        attributes: true,
        attributeFilter: ['data-w-theme'],
      })
    }
  }

  if (typeof window.matchMedia === 'function') {
    colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
    colorSchemeQuery.addEventListener?.('change', handleSystemThemeChange)
  }
}

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause))
}

function createEditor(api: MonacoApi) {
  const container = containerRef.value
  if (!container) throw new Error('Code editor container is not available.')

  const textModel = api.editor.createModel(props.value ?? '', props.language)
  model.value = textModel
  createdModel = true

  let instance: MonacoEditor.IStandaloneCodeEditor
  try {
    instance = api.editor.create(container, {
      ...props.options,
      model: textModel,
      theme: resolvedTheme(),
      readOnly: readOnlyState.value,
      automaticLayout: props.automaticLayout,
    })
  } catch (cause) {
    textModel.dispose()
    model.value = null
    createdModel = false
    throw cause
  }

  editor.value = instance
  appliedOptions = cloneOptionValue({ ...props.options, readOnly: readOnlyState.value }) as Record<
    string,
    unknown
  >

  disposables = [
    instance.onDidChangeModelContent(handleContentChange),
    instance.onDidFocusEditorText(() => emit('focus')),
    instance.onDidBlurEditorText(() => emit('blur')),
  ]

  loading.value = false
  emit('ready', instance)
}

async function load(): Promise<void> {
  if (destroyed || editor.value) return

  const token = ++loadToken
  loading.value = true
  loadError.value = null

  // Monaco needs DOM APIs and must not be imported during SSR.
  if (typeof window === 'undefined') {
    loading.value = false
    return
  }

  try {
    const imported = await import('monaco-editor')
    if (destroyed || token !== loadToken) return

    const candidate = imported as unknown as MonacoApi & { default?: MonacoApi }
    // Prefer the ESM namespace; fall back to the CJS interop default. Reading
    // `.default` unconditionally throws on strict ESM mock namespaces.
    monacoApi = candidate.editor ? candidate : (candidate.default as MonacoApi)

    // Wait for the container to be in the DOM before Monaco measures it.
    await nextTick()
    if (destroyed || token !== loadToken) return

    createEditor(monacoApi)
  } catch (cause) {
    if (destroyed || token !== loadToken) return

    disposeInstance()
    loadError.value = toError(cause)
    loading.value = false
    emit('error', loadError.value)
  }
}

let lastEmittedValue: string | null = null

function handleContentChange() {
  if (syncingFromProps) return
  const value = editor.value?.getValue() ?? ''
  lastEmittedValue = value
  emit('update:value', value)
  emit('change', value)
}

function disposeInstance() {
  for (const disposable of disposables) disposable.dispose()
  disposables = []
  lastEmittedValue = null

  editor.value?.dispose()
  editor.value = null

  if (createdModel) model.value?.dispose()
  model.value = null
  createdModel = false
}

function retry() {
  loadError.value = null
  void load()
}

function getEditor(): MonacoEditor.IStandaloneCodeEditor | null {
  return editor.value
}

function focus() {
  if (props.disabled) return
  editor.value?.focus()
}

function layout() {
  editor.value?.layout()
}

function getValue(): string {
  return editor.value?.getValue() ?? props.value ?? ''
}

/**
 * Replaces the buffer without resetting the viewport, folding state or the
 * undo stack. `setValue` rebuilds the model, which is wrong for a viewer that
 * receives streaming or polled updates.
 */
function replaceContent(instance: MonacoEditor.IStandaloneCodeEditor, next: string) {
  const textModel = instance.getModel()
  // Minimal test doubles only implement getValue/setValue; real Monaco models
  // always expose getFullModelRange.
  if (
    !textModel ||
    typeof textModel.getFullModelRange !== 'function' ||
    typeof textModel.pushEditOperations !== 'function'
  ) {
    instance.setValue(next)
    return
  }
  textModel.pushEditOperations(
    [],
    [{ range: textModel.getFullModelRange(), text: next }],
    () => null,
  )
}

function setValue(value: string) {
  const instance = editor.value
  if (!instance || instance.getValue() === value) return
  lastEmittedValue = null
  replaceContent(instance, value)
}

function setLanguage(language: string) {
  if (!monacoApi || !model.value) return
  monacoApi.editor.setModelLanguage(model.value, language)
}

function setTheme(theme: string) {
  // Explicit overrides survive `theme="auto"` watcher updates until the
  // `theme` prop itself changes.
  themeOverride = theme
  applyTheme()
}

watch(
  () => props.value,
  (value) => {
    const instance = editor.value
    if (!instance) return

    const next = value ?? ''
    if (next === lastEmittedValue || instance.getValue() === next) return
    lastEmittedValue = next

    syncingFromProps = true
    try {
      replaceContent(instance, next)
    } finally {
      syncingFromProps = false
    }
  },
)

watch(
  () => props.language,
  (language) => setLanguage(language),
)

watch(
  () => props.theme,
  () => {
    themeOverride = null
    applyTheme()
    syncThemeObservers()
  },
)

let appliedOptions: Record<string, unknown> = {}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function cloneOptionValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneOptionValue)
  if (isPlainObject(value)) {
    const copy: Record<string, unknown> = {}
    for (const key in value) copy[key] = cloneOptionValue(value[key])
    return copy
  }
  return value
}

function optionsEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => optionsEqual(item, b[index]))
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a)
    const keysB = Object.keys(b)
    if (keysA.length !== keysB.length) return false
    return keysA.every(
      (key) => Object.prototype.hasOwnProperty.call(b, key) && optionsEqual(a[key], b[key]),
    )
  }
  return false
}

/** Sends only the option keys that actually changed to Monaco. */
function syncOptions() {
  const instance = editor.value
  if (!instance) return

  const next = { ...props.options, readOnly: readOnlyState.value } as Record<string, unknown>
  const changed: Record<string, unknown> = {}
  for (const key in next) {
    if (!optionsEqual(next[key], appliedOptions[key])) changed[key] = next[key]
  }
  for (const key in appliedOptions) {
    if (!(key in next)) changed[key] = undefined
  }
  appliedOptions = cloneOptionValue(next) as Record<string, unknown>
  if (!Object.keys(changed).length) return

  type UpdateOptions = Parameters<MonacoEditor.IStandaloneCodeEditor['updateOptions']>[0]
  instance.updateOptions(changed as unknown as UpdateOptions)
}

watch(readOnlyState, syncOptions)
watch(() => props.options, syncOptions, { deep: true })

watch(
  () => props.disabled,
  (disabled) => {
    if (!disabled || typeof document === 'undefined') return
    const active = document.activeElement
    if (active instanceof HTMLElement && containerRef.value?.contains(active)) {
      active.blur()
    }
  },
)

watch(
  () => [props.width, props.height],
  () => {
    if (!props.automaticLayout && editor.value) {
      void nextTick(() => {
        editor.value?.layout()
      })
    }
  },
)

watch(
  () => props.automaticLayout,
  (automaticLayout) => {
    editor.value?.updateOptions({ automaticLayout })
  },
)

onMounted(() => {
  syncThemeObservers()
  void load()
})

onBeforeUnmount(() => {
  destroyed = true
  loadToken += 1
  stopThemeObservers()
  disposeInstance()
  monacoApi = null
})

defineExpose<CodeEditorExpose>({
  get editor() {
    return editor.value
  },
  getEditor,
  focus,
  layout,
  getValue,
  setValue,
  setLanguage,
  setTheme,
})
</script>

<template>
  <div
    ref="rootRef"
    class="w-code-editor"
    :class="rootClasses"
    :style="rootStyle"
    :aria-busy="loading ? 'true' : undefined"
    :aria-disabled="disabled ? 'true' : undefined"
  >
    <div ref="containerRef" class="w-code-editor__container" :inert="disabled || undefined" />

    <div v-if="loading" class="w-code-editor__loading" role="status" aria-live="polite">
      <slot name="loading">
        <span class="w-code-editor__spinner" aria-hidden="true" />
        <span>{{ labels.loading }}</span>
      </slot>
    </div>

    <div v-else-if="loadError" class="w-code-editor__error" role="alert">
      <slot name="error" :error="loadError" :retry="retry">
        <span class="w-code-editor__error-text">{{ errorMessage }}</span>
        <button type="button" class="w-code-editor__retry" @click="retry">
          {{ labels.retry }}
        </button>
      </slot>
    </div>
  </div>
</template>
