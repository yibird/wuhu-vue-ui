<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { Button } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import type { FileViewerLoadEvent, FileViewerReadyEvent } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))

interface EventLogEntry {
  id: number
  text: string
}

const viewerRef = ref<InstanceType<typeof FileViewer> | null>(null)
const page = ref(1)
const zoom = ref(1)
const readyInfo = ref('等待加载')
const events = ref<EventLogEntry[]>([])
let nextEventId = 0

function log(message: string) {
  nextEventId += 1
  events.value = [{ id: nextEventId, text: message }, ...events.value].slice(0, 7)
}

function handleLoad(event: FileViewerLoadEvent) {
  log(`load · ${event.meta.name}`)
}

function handleReady(event: FileViewerReadyEvent) {
  readyInfo.value = `${event.meta.label} · ${event.pageCount} 页 · ${event.capabilities.paged ? '分页' : '连续'}`
  log(`ready · ${event.pageCount} 页`)
}

function handlePageChange(value: number) {
  log(`page-change · ${value}`)
}

function handleZoomChange(value: number) {
  log(`zoom-change · ${Math.round(value * 100)}%`)
}

function handleRotationChange(value: number) {
  log(`rotation-change · ${value}°`)
}

function handleError(error: Error) {
  log(`error · ${error.message}`)
}

function externalZoomIn() {
  viewerRef.value?.zoomIn()
}

function externalZoomOut() {
  viewerRef.value?.zoomOut()
}

function externalNextPage() {
  viewerRef.value?.nextPage()
}

function externalPreviousPage() {
  viewerRef.value?.previousPage()
}
</script>

<template>
  <article class="viewer-card">
    <div class="viewer-card__controls">
      <div class="demo-actions">
        <Button aria-label="上一页" @click="externalPreviousPage">上一页</Button>
        <Button aria-label="下一页" @click="externalNextPage">下一页</Button>
        <Button aria-label="缩小" @click="externalZoomOut">缩小</Button>
        <Button aria-label="放大" @click="externalZoomIn">放大</Button>
      </div>
      <span class="hint">{{ readyInfo }}</span>
    </div>

    <FileViewer
      ref="viewerRef"
      v-model:page="page"
      v-model:zoom="zoom"
      src="/samples/sample.docx"
      name="sample.docx"
      :theme="viewerTheme"
      height="440px"
      @load="handleLoad"
      @ready="handleReady"
      @page-change="handlePageChange"
      @zoom-change="handleZoomChange"
      @rotation-change="handleRotationChange"
      @error="handleError"
    />

    <div class="viewer-card__footer">
      <span>
        当前状态
        <strong>{{ page }} 页 · {{ Math.round(zoom * 100) }}%</strong>
      </span>
      <div class="event-log">
        <span v-if="events.length === 0" class="hint">事件将显示在这里</span>
        <span v-for="event in events" :key="event.id" class="event-chip">{{ event.text }}</span>
      </div>
    </div>
  </article>
</template>
