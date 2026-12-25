<script setup lang="ts">
import { useRaf } from '@wuhu-vue-ui/core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { defaultCapabilities } from '../core/capabilities'
import { toRendererError } from '../core/errors'
import { createObjectUrlPool } from '../core/format'
import { printHtml } from '../core/print'
import type { FileViewerRendererProps } from '../types'

const props = defineProps<FileViewerRendererProps>()

const emit = defineEmits<{
  ready: [
    payload: {
      pageCount: number
      capabilities: { zoom: boolean; rotate: boolean; paged: boolean; print: boolean }
    },
  ]
  error: [error: Error]
  'page-change': [page: number]
}>()

const pages = shallowRef<string[]>([])
const pageElements: Array<HTMLElement | null> = []
let reportedPage = 1
const loaded = ref(false)
const scrollRef = shallowRef<HTMLElement>()
let urls = createObjectUrlPool()
let disposed = false
let parseToken = 0
let scrollLockTarget: number | null = null
let scrollLockTimer: ReturnType<typeof setTimeout> | undefined

function clearScrollLock() {
  scrollLockTarget = null
  if (scrollLockTimer !== undefined) {
    clearTimeout(scrollLockTimer)
    scrollLockTimer = undefined
  }
}

function zoomScale(): number {
  return Number.isFinite(props.zoom) && props.zoom > 0 ? props.zoom : 1
}

const pageSize = computed(() => props.options.office?.pageSize ?? 'a4')
const pageWidth = computed(() => (pageSize.value === 'letter' ? 816 : 794))
const pageMinHeight = computed(() => (pageSize.value === 'letter' ? 1056 : 1123))

function setPageRef(index: number, el: unknown) {
  pageElements[index] = el instanceof HTMLElement ? el : null
}

function decodeRtf(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252', { fatal: false }).decode(buffer)
  }
}

async function parse(): Promise<void> {
  const token = ++parseToken
  const nextUrls = createObjectUrlPool()
  let parsed = false
  try {
    if (props.source.extension === 'rtf') {
      const [buffer, { parseRtf }] = await Promise.all([
        props.source.getArrayBuffer(),
        import('../core/rtf'),
      ])
      if (disposed || token !== parseToken) {
        nextUrls.clear()
        return
      }
      pages.value = [parseRtf(decodeRtf(buffer))]
      urls.clear()
      urls = nextUrls
      loaded.value = true
      emit('ready', {
        pageCount: 1,
        capabilities: defaultCapabilities(props.kind),
      })
      parsed = true
    } else {
      const [buffer, { ZipArchive }, { createZipMediaResolver }] = await Promise.all([
        props.source.getArrayBuffer(),
        import('../core/zip'),
        import('../core/zip-media'),
      ])
      if (disposed || token !== parseToken) {
        nextUrls.clear()
        return
      }
      const zip = await ZipArchive.open(buffer)
      const resolveMedia = createZipMediaResolver(
        zip,
        nextUrls,
        () => disposed || token !== parseToken,
      ).resolve

      const isOdt = props.source.extension === 'odt'
      const result = isOdt
        ? await (await import('../core/odf')).parseOdt(zip, resolveMedia, props.locale)
        : await (
            await import('../core/docx')
          ).parseDocx(zip, { maxPages: props.options.office?.maxPages }, resolveMedia)
      if (disposed || token !== parseToken) {
        nextUrls.clear()
        return
      }

      pages.value = result.pages
      urls.clear()
      urls = nextUrls
      loaded.value = true
      emit('ready', {
        pageCount: pages.value.length,
        capabilities: defaultCapabilities(props.kind),
      })
      parsed = true
    }
  } catch (cause) {
    nextUrls.clear()
    if (disposed || token !== parseToken) return
    loaded.value = true
    emit('error', toRendererError(props.messages.renderers.docx.parseError, cause))
  }

  if (parsed) {
    await nextTick()
    if (!disposed && token === parseToken) {
      reportedPage = props.page
      scrollToPage(props.page)
    }
  }
}

function scrollToPage(page: number) {
  const container = scrollRef.value
  if (!container) return
  const target =
    pageElements[page - 1] ?? container.querySelector<HTMLElement>(`[data-page="${page}"]`)
  if (!target) return

  try {
    const scale = zoomScale()
    const offset =
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      16 * scale
    const top = Math.max(0, offset)
    if (typeof container.scrollTo === 'function') {
      scrollLockTarget = top
      if (scrollLockTimer !== undefined) clearTimeout(scrollLockTimer)
      scrollLockTimer = setTimeout(clearScrollLock, 600)
      container.scrollTo({ top, behavior: 'smooth' })
    } else {
      clearScrollLock()
      container.scrollTop = top
    }
  } catch {
    clearScrollLock()
    // Ignore environments without layout support.
  }
}

function print(): boolean {
  const body = pages.value
    .map(
      (page) =>
        `<article class="w-file-viewer__docx-page" style="width:${pageWidth.value}px;min-height:${pageMinHeight.value}px;">${page}</article>`,
    )
    .join('')
  return printHtml(
    props.source.name,
    body,
    `.w-file-viewer__docx-page { width:${pageWidth.value}px; min-height:${pageMinHeight.value}px; padding:62px 64px; background:#fff; margin:0 auto 18px; font-size:14px; line-height:1.5; }
     .w-file-viewer__docx-table { width:100%; border-collapse:collapse; margin:10px 0; }
     .w-file-viewer__docx-table td { border:1px solid #cbd5e1; padding:5px 7px; vertical-align:top; }
     .w-file-viewer__docx-image img { max-width:100%; height:auto; }
     .w-file-viewer__docx-heading { font-weight:700; margin:1em 0 .5em; }
     .w-file-viewer__docx-heading--1 { font-size:28px; } .w-file-viewer__docx-heading--2 { font-size:24px; }
     .w-file-viewer__docx-heading--3 { font-size:20px; } .w-file-viewer__docx-heading--4 { font-size:18px; }
     .w-file-viewer__docx-heading--5 { font-size:16px; } .w-file-viewer__docx-heading--6 { font-size:14px; }`,
  )
}

function syncScrollPage() {
  const container = scrollRef.value
  if (!container) return
  if (scrollLockTarget !== null) {
    if (Math.abs(container.scrollTop - scrollLockTarget) <= 4) {
      clearScrollLock()
    }
    return
  }
  const count = pages.value.length
  if (count === 0) return

  const threshold = 24 * zoomScale()
  const containerTop = container.getBoundingClientRect().top
  let current = 1
  let low = 0
  let high = count - 1
  while (low <= high) {
    const mid = (low + high) >> 1
    let probe = mid
    while (probe <= high && !pageElements[probe]) probe += 1
    if (probe > high) {
      high = mid - 1
      continue
    }
    const el = pageElements[probe]!
    if (el.getBoundingClientRect().top - containerTop <= threshold) {
      current = probe + 1
      low = probe + 1
    } else {
      high = mid - 1
    }
  }

  if (current === reportedPage) return
  reportedPage = current
  emit('page-change', current)
}

const scrollRaf = useRaf(syncScrollPage)

function handleScroll() {
  scrollRaf.schedule()
}

defineExpose({ print })

watch(
  () => props.page,
  (page) => {
    if (page === reportedPage) return
    reportedPage = page
    scrollToPage(page)
  },
)

watch(
  () => props.options.office?.maxPages,
  () => {
    if (props.source.extension === 'rtf') return
    void parse()
  },
)

onMounted(parse)
onBeforeUnmount(() => {
  disposed = true
  clearScrollLock()
  scrollRaf.cancel()
  pageElements.length = 0
  urls.clear()
})
</script>

<template>
  <div v-if="loaded && pages.length === 0" class="w-file-viewer__placeholder">
    <p>{{ messages.renderers.docx.empty }}</p>
  </div>
  <div
    v-else
    ref="scrollRef"
    class="w-file-viewer__docx-scroll w-file-viewer__scroll"
    tabindex="0"
    @scroll.passive="handleScroll"
    @wheel.passive="clearScrollLock"
    @pointerdown.passive="clearScrollLock"
    @touchstart.passive="clearScrollLock"
  >
    <div class="w-file-viewer__docx-pages" :style="{ zoom: String(zoom) }">
      <!--
        Controlled v-html exception: page markup is assembled by core/docx.ts
        and core/odf.ts only, with escapeHtml / escapeAttribute / sanitizeUrl
        applied to every text and URL. No authored markup is injected as-is.
      -->
      <article
        v-for="(page, index) in pages"
        :key="index"
        :ref="(el) => setPageRef(index, el)"
        class="w-file-viewer__docx-page"
        :data-page="index + 1"
        :style="{ width: `${pageWidth}px`, minHeight: `${pageMinHeight}px` }"
        v-html="page"
      />
    </div>
  </div>
</template>
