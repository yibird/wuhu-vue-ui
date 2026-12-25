<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onErrorCaptured,
  ref,
  shallowRef,
  watch,
  type CSSProperties,
  type ComponentPublicInstance,
} from 'vue'
import ViewerStateOverlay from './components/ViewerStateOverlay.vue'
import ViewerStatusBar from './components/ViewerStatusBar.vue'
import ViewerToolbar from './components/ViewerToolbar.vue'
import { useViewerDrop } from './composables/useViewerDrop'
import { useViewerFullscreen } from './composables/useViewerFullscreen'
import { useViewerNavigation } from './composables/useViewerNavigation'
import { useViewerSource } from './composables/useViewerSource'
import { useViewerTheme } from './composables/useViewerTheme'
import { toCssSize } from './core/format'
import { resolveFileViewerMessages } from './i18n'

const FileInfoPanel = defineAsyncComponent(() => import('./components/FileInfoPanel.vue'))
const ViewerWatermark = defineAsyncComponent(() => import('./components/ViewerWatermark.vue'))
import type {
  FileViewerCapabilities,
  FileViewerEmits,
  FileViewerErrorSlotProps,
  FileViewerProps,
  FileViewerStateSlotProps,
  FileViewerStatusBarSlotProps,
  FileViewerToolbarSlotProps,
} from './types'

const props = withDefaults(defineProps<FileViewerProps>(), {
  src: '',
  file: null,
  name: '',
  type: '',
  options: () => ({}),
  locale: 'en',
  messages: () => ({}),
  title: '',
  width: '100%',
  height: '600px',
  theme: 'auto',
  themeVars: () => ({}),
  showThemeToggle: true,
  showToolbar: true,
  showStatusBar: true,
  showFileInfo: true,
  allowDownload: true,
  allowPrint: true,
  allowOpen: true,
  allowFullscreen: true,
  allowZoom: true,
  allowRotate: true,
  watermark: '',
  watermarkOptions: () => ({}),
  initialPage: 1,
  initialZoom: 1,
  initialRotation: 0,
  minZoom: 0.25,
  maxZoom: 4,
  zoomStep: 0.25,
  renderers: () => ({}),
  keyboard: true,
  wheelZoom: true,
})

const emit = defineEmits<FileViewerEmits>()

defineSlots<{
  toolbar?: (props: FileViewerToolbarSlotProps) => unknown
  'toolbar-left'?: (props: FileViewerToolbarSlotProps) => unknown
  'toolbar-actions'?: (props: FileViewerToolbarSlotProps) => unknown
  loading?: (props: FileViewerStateSlotProps) => unknown
  empty?: (props: FileViewerStateSlotProps) => unknown
  error?: (props: FileViewerErrorSlotProps) => unknown
  watermark?: (props: { text: string }) => unknown
  'status-bar'?: (props: FileViewerStatusBarSlotProps) => unknown
}>()

const rootRef = shallowRef<HTMLElement>()
const rendererRef = shallowRef<ComponentPublicInstance & { print?: () => boolean | void }>()
const showInfo = ref(false)
const capabilities = ref<FileViewerCapabilities>({
  zoom: false,
  rotate: false,
  paged: false,
  print: false,
})

const messages = computed(() => resolveFileViewerMessages(props.locale, props.messages))

const { resolvedTheme, isDark, setTheme, toggleTheme } = useViewerTheme({
  theme: () => props.theme,
  onUpdateTheme: (next) => emit('update:theme', next),
})

const { isFullscreen, pseudoFullscreen, toggleFullscreen, exitFullscreen, exitPseudoFullscreen } =
  useViewerFullscreen({
    rootRef,
    onFullscreenChange: (active) => emit('fullscreen-change', active),
  })

const { isDraggingFile, handleDragEnter, handleDragOver, handleDragLeave, handleDrop } =
  useViewerDrop((file) => emit('file-drop', file))

const {
  page,
  pageInput,
  pageCount,
  zoom,
  rotation,
  syncPageInput,
  applyPage,
  goToPage,
  previousPage,
  nextPage,
  commitPageInput,
  zoomIn,
  zoomOut,
  resetZoom,
  rotateLeft,
  rotateRight,
  resetForSource,
  handleWheel,
  handleKeydown,
} = useViewerNavigation({
  props,
  capabilities,
  showInfo,
  exitPseudoFullscreen,
  toggleFullscreen,
  onUpdatePage: (next) => emit('update:page', next),
  onUpdateZoom: (next) => emit('update:zoom', next),
  onUpdateRotation: (next) => emit('update:rotation', next),
})

const {
  source,
  meta,
  rendererComponent,
  rendererKey,
  status,
  error,
  notice,
  rebuildSource,
  applyRendererReady,
  handleRendererError,
  download,
  print,
  openFile,
  cleanup: cleanupSource,
} = useViewerSource({
  props,
  messages,
  capabilities,
  page,
  pageCount,
  showInfo,
  rendererRef,
  resetForSource,
  applyPage,
  syncPageInput,
  onLoad: (event) => emit('load', event),
  onReady: (event) => emit('ready', event),
  onError: (cause) => emit('error', cause),
  onDownload: (current) => emit('download', current),
  onOpen: (current) => emit('open', current),
  onPrint: (current) => emit('print', current),
})

const displayTitle = computed(
  () => props.title || meta.value?.name || messages.value.viewer.untitled,
)
const showLoading = computed(() => status.value === 'loading')

const rootClass = computed(() => ({
  'w-file-viewer': true,
  'is-dark': isDark.value,
  'is-light': !isDark.value,
  'is-fullscreen': isFullscreen.value,
  'is-pseudo-fullscreen': pseudoFullscreen.value,
  'has-toolbar': props.showToolbar,
}))

const rootStyle = computed(
  () =>
    ({
      width: toCssSize(props.width),
      height: toCssSize(props.height),
      ...props.themeVars,
    }) as CSSProperties,
)

const toolbarSlotProps = computed<FileViewerToolbarSlotProps>(() => ({
  source: source.value,
  meta: meta.value,
  page: page.value,
  pageCount: pageCount.value,
  zoom: zoom.value,
  rotation: rotation.value,
  theme: resolvedTheme.value,
  loading: showLoading.value,
  capabilities: capabilities.value,
  zoomIn,
  zoomOut,
  resetZoom,
  rotateLeft,
  rotateRight,
  previousPage,
  nextPage,
  goToPage,
  download,
  print,
  toggleFullscreen,
  toggleTheme,
}))

const stateSlotProps = computed<FileViewerStateSlotProps>(() => ({
  source: source.value,
  meta: meta.value,
}))

const statusBarSlotProps = computed<FileViewerStatusBarSlotProps>(() => ({
  source: source.value,
  meta: meta.value,
  page: page.value,
  pageCount: pageCount.value,
  zoom: zoom.value,
}))

function handleRendererPageChange(next: number) {
  applyPage(next, true)
}

function getState() {
  return {
    source: source.value,
    meta: meta.value,
    status: status.value,
    page: page.value,
    pageCount: pageCount.value,
    zoom: zoom.value,
    rotation: rotation.value,
    theme: resolvedTheme.value,
    capabilities: capabilities.value,
  }
}

defineExpose({
  reload: rebuildSource,
  zoomIn,
  zoomOut,
  resetZoom,
  rotateLeft,
  rotateRight,
  previousPage,
  nextPage,
  goToPage,
  download,
  print,
  open: openFile,
  toggleFullscreen,
  toggleTheme,
  setTheme,
  getState,
})

watch(
  () => [props.src, props.file, props.name, props.type, props.size] as const,
  ([nextSrc, nextFile, nextName, nextType, nextSize], previous) => {
    if (
      previous &&
      nextFile &&
      nextFile === previous[1] &&
      nextName === previous[2] &&
      nextType === previous[3] &&
      nextSize === previous[4] &&
      nextSrc !== previous[0]
    ) {
      return
    }
    rebuildSource()
  },
  { immediate: true },
)

watch(
  () => props.allowFullscreen,
  (allowed) => {
    if (!allowed && isFullscreen.value) {
      void exitFullscreen()
    }
  },
)

onErrorCaptured((cause) => {
  handleRendererError(cause)
  return false
})

onBeforeUnmount(cleanupSource)
</script>

<template>
  <div
    ref="rootRef"
    :class="rootClass"
    :style="rootStyle"
    role="region"
    tabindex="0"
    :aria-label="displayTitle"
    :data-w-file-viewer-theme="resolvedTheme"
    :data-kind="meta?.kind"
    :data-status="status"
    :aria-busy="showLoading"
    @keydown="handleKeydown"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <ViewerToolbar
      v-if="showToolbar"
      v-model:page-input="pageInput"
      :display-title="displayTitle"
      :meta="meta"
      :messages="messages.viewer"
      :page="page"
      :page-count="pageCount"
      :zoom="zoom"
      :min-zoom="minZoom"
      :max-zoom="maxZoom"
      :capabilities="capabilities"
      :is-dark="isDark"
      :is-fullscreen="isFullscreen"
      :show-info="showInfo"
      :show-theme-toggle="showThemeToggle"
      :show-file-info="showFileInfo"
      :allow-download="allowDownload"
      :allow-open="allowOpen"
      :allow-print="allowPrint"
      :allow-zoom="allowZoom"
      :allow-rotate="allowRotate"
      :allow-fullscreen="allowFullscreen"
      :has-source="Boolean(source)"
      :slot-props="toolbarSlotProps"
      @previous-page="previousPage"
      @next-page="nextPage"
      @commit-page="commitPageInput"
      @zoom-in="zoomIn"
      @zoom-out="zoomOut"
      @reset-zoom="resetZoom"
      @rotate-left="rotateLeft"
      @rotate-right="rotateRight"
      @download="download"
      @open="openFile"
      @print="print"
      @toggle-info="showInfo = !showInfo"
      @toggle-theme="toggleTheme"
      @toggle-fullscreen="toggleFullscreen"
    >
      <template v-if="$slots.toolbar" #toolbar="slotProps">
        <slot name="toolbar" v-bind="slotProps" />
      </template>
      <template v-if="$slots['toolbar-left']" #toolbar-left="slotProps">
        <slot name="toolbar-left" v-bind="slotProps" />
      </template>
      <template v-if="$slots['toolbar-actions']" #toolbar-actions="slotProps">
        <slot name="toolbar-actions" v-bind="slotProps" />
      </template>
    </ViewerToolbar>

    <div class="w-file-viewer__content" @wheel="handleWheel">
      <div
        v-if="status !== 'empty' && !(status === 'error' && error) && rendererComponent && meta"
        class="w-file-viewer__renderer"
      >
        <component
          :is="rendererComponent"
          :key="rendererKey"
          ref="rendererRef"
          :source="source!"
          :kind="meta.kind"
          :options="options"
          :locale="locale"
          :messages="messages"
          :theme="resolvedTheme"
          :zoom="zoom"
          :rotation="rotation"
          :page="page"
          @ready="applyRendererReady"
          @error="handleRendererError"
          @page-change="handleRendererPageChange"
        />
      </div>

      <ViewerStateOverlay
        :status="status"
        :error="error"
        :show-loading="showLoading"
        :is-dragging-file="isDraggingFile"
        :notice="notice"
        :messages="messages.viewer"
        :state-slot-props="stateSlotProps"
        @retry="rebuildSource"
      >
        <template v-if="$slots.empty" #empty="slotProps">
          <slot name="empty" v-bind="slotProps" />
        </template>
        <template v-if="$slots.error" #error="slotProps">
          <slot name="error" v-bind="slotProps" />
        </template>
        <template v-if="$slots.loading" #loading="slotProps">
          <slot name="loading" v-bind="slotProps" />
        </template>
      </ViewerStateOverlay>

      <ViewerWatermark v-if="watermark" :text="watermark" :options="watermarkOptions">
        <template v-if="$slots.watermark" #watermark="slotProps">
          <slot name="watermark" v-bind="slotProps" />
        </template>
      </ViewerWatermark>
    </div>

    <FileInfoPanel
      v-if="showInfo && meta"
      :meta="meta"
      :source="source"
      :messages="messages.viewer"
      :locale="locale"
      @close="showInfo = false"
    />

    <ViewerStatusBar
      v-if="showStatusBar"
      :messages="messages.viewer"
      :meta="meta"
      :locale="locale"
      :capabilities="capabilities"
      :page="page"
      :page-count="pageCount"
      :zoom="zoom"
      :slot-props="statusBarSlotProps"
    >
      <template v-if="$slots['status-bar']" #status-bar="slotProps">
        <slot name="status-bar" v-bind="slotProps" />
      </template>
    </ViewerStatusBar>
  </div>
</template>
