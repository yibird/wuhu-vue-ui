<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { Button } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))
const watermark = ref(true)
const showStatus = ref(true)
const viewerOptions = { markdown: { baseUrl: '/samples/' } }
</script>

<template>
  <article class="viewer-card">
    <FileViewer
      src="/samples/readme.md"
      name="readme.md"
      :theme="viewerTheme"
      :options="viewerOptions"
      :watermark="watermark ? 'WUHU UI · CUSTOM' : ''"
      :show-status-bar="showStatus"
      height="420px"
    >
      <template #toolbar-actions="{ download, toggleTheme, resetZoom, zoom }">
        <Button @click="watermark = !watermark">
          {{ watermark ? '隐藏水印' : '显示水印' }}
        </Button>
        <Button @click="showStatus = !showStatus">
          {{ showStatus ? '隐藏状态栏' : '显示状态栏' }}
        </Button>
        <Button @click="resetZoom">{{ Math.round(zoom * 100) }}%</Button>
        <Button @click="download">下载</Button>
        <Button @click="toggleTheme">切换主题</Button>
      </template>

      <template #status-bar="{ meta, zoom: statusZoom }">
        <span>{{ meta?.label }} · {{ Math.round(statusZoom * 100) }}% · 自定义状态栏</span>
      </template>
    </FileViewer>
  </article>
</template>
