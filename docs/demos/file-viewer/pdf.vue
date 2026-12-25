<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { Button } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import type { FileViewerReadyEvent } from '@wuhu-vue-ui/file-viewer'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))

const page = ref(1)
const zoom = ref(1)
const pageCount = ref(0)
const options = { pdf: { workerSrc, textLayer: true } }

function handleReady(event: FileViewerReadyEvent) {
  pageCount.value = event.pageCount
}

function previousPage() {
  page.value = Math.max(1, page.value - 1)
}

function nextPage() {
  page.value = Math.min(pageCount.value || page.value + 1, page.value + 1)
}

function zoomOut() {
  zoom.value = Math.max(0.5, Math.round((zoom.value - 0.25) * 100) / 100)
}

function zoomIn() {
  zoom.value = Math.min(3, Math.round((zoom.value + 0.25) * 100) / 100)
}
</script>

<template>
  <article class="viewer-card">
    <div class="viewer-card__controls">
      <div class="demo-actions">
        <Button @click="previousPage">上一页</Button>
        <Button @click="nextPage">下一页</Button>
        <Button @click="zoomOut">缩小</Button>
        <Button @click="zoomIn">放大</Button>
      </div>
      <span class="hint"
        >第 {{ page }} / {{ pageCount || '—' }} 页 · {{ Math.round(zoom * 100) }}%</span
      >
    </div>

    <FileViewer
      v-model:page="page"
      v-model:zoom="zoom"
      src="/samples/sample.pdf"
      name="sample.pdf"
      :theme="viewerTheme"
      :options="options"
      height="520px"
      @ready="handleReady"
    />
  </article>
</template>
