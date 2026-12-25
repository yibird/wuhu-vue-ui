<script setup lang="ts">
import { computed } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))
const viewerOptions = { archive: { maxEntries: 200, maxPreviewBytes: 512 * 1024 } }
</script>

<template>
  <article class="viewer-card">
    <FileViewer
      src="/samples/sample.zip"
      name="sample.zip"
      :theme="viewerTheme"
      :options="viewerOptions"
      height="460px"
    />
    <div class="viewer-card__footer">
      <span>ZIP / TAR 会列出目录结构，点击文本或图片条目可直接预览。</span>
      <span class="hint">解压数量与单条预览大小均有限制</span>
    </div>
  </article>
</template>
