<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { Button } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))

const page = ref(1)
</script>

<template>
  <article class="viewer-card">
    <div class="viewer-card__controls">
      <span class="hint">EPUB 按章节分页，可通过工具栏或下方按钮切换章节</span>
      <div class="demo-actions">
        <Button @click="page = Math.max(1, page - 1)">上一章</Button>
        <Button @click="page += 1">下一章</Button>
      </div>
    </div>

    <FileViewer
      v-model:page="page"
      src="/samples/sample.epub"
      name="sample.epub"
      :theme="viewerTheme"
      height="520px"
    />
  </article>
</template>
