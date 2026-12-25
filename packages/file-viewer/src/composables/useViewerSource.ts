import { useTimeoutFn } from '@wuhu-vue-ui/core'
import {
  computed,
  markRaw,
  nextTick,
  ref,
  shallowRef,
  type ComponentPublicInstance,
  type ComputedRef,
  type Ref,
} from 'vue'
import { defaultCapabilities } from '../core/capabilities'
import { detectFormat } from '../core/detect'
import { toError } from '../core/format'
import { printUrl } from '../core/print'
import { createFileViewerSource } from '../core/source'
import { loadFileViewerRenderer } from '../renderers/registry'
import type {
  FileViewerCapabilities,
  FileViewerLoadEvent,
  FileViewerMessages,
  FileViewerMeta,
  FileViewerProps,
  FileViewerReadyEvent,
  FileViewerRendererComponent,
  FileViewerRendererReadyEvent,
  FileViewerSource,
  FileViewerStatus,
} from '../types'

export interface UseViewerSourceOptions {
  props: FileViewerProps
  messages: ComputedRef<FileViewerMessages>
  capabilities: Ref<FileViewerCapabilities>
  page: Ref<number>
  pageCount: Ref<number>
  showInfo: Ref<boolean>
  rendererRef: Ref<(ComponentPublicInstance & { print?: () => boolean | void }) | undefined>
  resetForSource: () => void
  applyPage: (next: number, notify: boolean) => void
  syncPageInput: () => void
  onLoad: (event: FileViewerLoadEvent) => void
  onReady: (event: FileViewerReadyEvent) => void
  onError: (error: Error) => void
  onDownload: (source: FileViewerSource) => void
  onOpen: (source: FileViewerSource) => void
  onPrint: (source: FileViewerSource) => void
}

export function useViewerSource(options: UseViewerSourceOptions) {
  const { props, capabilities } = options

  const source = shallowRef<FileViewerSource | null>(null)
  const rendererComponent = shallowRef<FileViewerRendererComponent | null>(null)
  const rendererKey = ref(0)
  const status = ref<FileViewerStatus>('empty')
  const error = shallowRef<Error | null>(null)
  const remoteSize = ref<number | undefined>()
  const notice = ref<{ text: string; error: boolean } | null>(null)

  const noticeTimeout = useTimeoutFn(() => {
    notice.value = null
  }, 3200)

  let loadToken = 0
  let sizeToken = 0
  let sizeAbort: AbortController | undefined
  let pendingDisposals: FileViewerSource[] = []
  let disposeScheduled = false
  let isUnmounting = false

  const meta = computed<FileViewerMeta | null>(() => {
    const current = source.value
    if (!current) return null
    const detected = detectFormat(current.name, current.mime)
    return {
      name: current.name,
      extension: current.extension,
      mime: current.mime,
      size: current.size ?? remoteSize.value,
      kind: current.kind,
      label: detected.label,
      supported: detected.supported,
    }
  })

  function showNotice(text: string, isError = false) {
    notice.value = { text, error: isError }
    noticeTimeout.stop()
    noticeTimeout.start()
  }

  async function probeRemoteSize(current: FileViewerSource): Promise<void> {
    if (typeof window === 'undefined' || current.size !== undefined || current.file) return
    if (!/^https?:\/\//i.test(current.url) || typeof fetch !== 'function') return

    sizeAbort?.abort()
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined
    sizeAbort = controller

    const token = sizeToken
    try {
      const response = await fetch(current.url, {
        method: 'HEAD',
        ...(controller ? { signal: controller.signal } : {}),
      })
      if (token !== sizeToken || !response.ok) return
      const header = response.headers.get('content-length')
      const value = header === null ? Number.NaN : Number.parseInt(header, 10)
      if (Number.isFinite(value) && value >= 0) remoteSize.value = value
    } catch {
      // Optional metadata: HEAD may be blocked by CORS or aborted.
    } finally {
      if (sizeAbort === controller) sizeAbort = undefined
    }
  }

  function flushPendingDisposals() {
    if (pendingDisposals.length === 0) return
    const targets = pendingDisposals
    pendingDisposals = []
    for (const target of targets) target.dispose()
  }

  function scheduleSourceDispose(target: FileViewerSource) {
    if (isUnmounting) {
      target.dispose()
      return
    }
    pendingDisposals.push(target)
    if (disposeScheduled) return

    disposeScheduled = true
    void nextTick(() => {
      disposeScheduled = false
      if (isUnmounting) return
      flushPendingDisposals()
    })
  }

  function handleRendererError(cause: unknown) {
    const normalized = toError(cause)
    status.value = 'error'
    error.value = normalized
    options.onError(normalized)
  }

  function applyRendererReady(payload: FileViewerRendererReadyEvent) {
    status.value = 'ready'
    options.pageCount.value = Math.max(0, payload.pageCount || 0)
    capabilities.value = {
      ...capabilities.value,
      ...payload.capabilities,
    }
    if (options.pageCount.value > 0) {
      const clamped = Math.min(options.page.value, options.pageCount.value)
      options.applyPage(clamped, props.page !== undefined)
    } else {
      options.page.value = 1
      options.syncPageInput()
    }
    const current = source.value
    const currentMeta = meta.value
    if (current && currentMeta) {
      options.onReady({
        source: current,
        meta: currentMeta,
        pageCount: options.pageCount.value,
        capabilities: capabilities.value,
      })
    }
  }

  async function loadRenderer(current: FileViewerSource): Promise<void> {
    if (typeof window === 'undefined') return
    const token = ++loadToken
    try {
      const component = await loadFileViewerRenderer(current.kind, props.renderers)
      if (token !== loadToken) return
      rendererComponent.value = markRaw(component)
      rendererKey.value += 1
    } catch (cause) {
      if (token !== loadToken) return
      handleRendererError(cause)
    }
  }

  function rebuildSource() {
    loadToken += 1
    sizeToken += 1
    sizeAbort?.abort()
    sizeAbort = undefined
    remoteSize.value = undefined
    rendererComponent.value = null
    error.value = null
    status.value = 'loading'
    options.showInfo.value = false
    rendererKey.value += 1
    options.resetForSource()

    const previous = source.value
    const next = createFileViewerSource({
      src: props.src,
      file: props.file,
      name: props.name,
      type: props.type,
      size: props.size,
    })
    source.value = next
    if (previous) scheduleSourceDispose(previous)

    if (!next) {
      status.value = 'empty'
      capabilities.value = defaultCapabilities(undefined)
      return
    }

    capabilities.value = defaultCapabilities(next.kind)
    const detected = detectFormat(next.name, next.mime)
    options.onLoad({
      source: next,
      meta: {
        name: next.name,
        extension: next.extension,
        mime: next.mime,
        size: next.size,
        kind: next.kind,
        label: detected.label,
        supported: detected.supported,
      },
    })

    void probeRemoteSize(next)
    void loadRenderer(next)
  }

  async function download(): Promise<void> {
    const current = source.value
    if (!current) return
    const viewerMessages = options.messages.value.viewer
    let downloadMod: typeof import('../core/download') | undefined
    try {
      const [mod, blob] = await Promise.all([import('../core/download'), current.getBlob()])
      downloadMod = mod
      if (isUnmounting || current !== source.value) return
      mod.triggerDownload(blob, current.name)
      options.onDownload(current)
      showNotice(viewerMessages.downloadStarted)
    } catch (cause) {
      if (
        isUnmounting ||
        current !== source.value ||
        (cause instanceof Error && cause.name === 'AbortError')
      ) {
        return
      }
      if (current.url) {
        const mod = downloadMod ?? (await import('../core/download').catch(() => undefined))
        if (isUnmounting || current !== source.value) return
        if (mod?.openInNewTab(current.url)) {
          options.onOpen(current)
          showNotice(viewerMessages.downloadFallback)
          return
        }
      }
      showNotice(viewerMessages.downloadFailed, true)
    }
  }

  function print() {
    const current = source.value
    if (!current) return
    const renderer = options.rendererRef.value
    if (typeof renderer?.print === 'function') {
      if (renderer.print() === false) {
        showNotice(options.messages.value.viewer.printBlocked, true)
        return
      }
    } else if (!printUrl(current.url)) {
      showNotice(options.messages.value.viewer.printBlocked, true)
      return
    }
    options.onPrint(current)
  }

  async function openFile(): Promise<void> {
    const current = source.value
    if (!current) return
    try {
      const { openInNewTab } = await import('../core/download')
      if (isUnmounting || current !== source.value) return
      if (!openInNewTab(current.url)) {
        showNotice(options.messages.value.viewer.openBlocked, true)
        return
      }
      options.onOpen(current)
    } catch {
      if (isUnmounting || current !== source.value) return
      showNotice(options.messages.value.viewer.openBlocked, true)
    }
  }

  function cleanup() {
    loadToken += 1
    sizeToken += 1
    sizeAbort?.abort()
    sizeAbort = undefined
    isUnmounting = true
    noticeTimeout.stop()
    flushPendingDisposals()
    source.value?.dispose()
  }

  return {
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
    cleanup,
  }
}
