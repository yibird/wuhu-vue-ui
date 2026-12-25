<script setup lang="ts">
import { computed } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))
</script>

<template>
  <article class="viewer-card">
    <FileViewer
      src="/samples/sample.wav"
      name="sample.wav"
      :theme="viewerTheme"
      :allow-zoom="false"
      :allow-rotate="false"
      :show-status-bar="false"
      height="340px"
    />
    <div class="viewer-card__footer">
      <span>音频由浏览器原生 <code>audio</code> 播放，工具栏保留下载与打开能力。</span>
    </div>
  </article>
</template>
