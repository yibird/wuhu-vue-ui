<script setup lang="ts">
import { computed } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))
const markdownOptions = { markdown: { baseUrl: '/samples/' } }
</script>

<template>
  <FileViewer
    src="/samples/readme.md"
    name="readme.md"
    :theme="viewerTheme"
    :options="markdownOptions"
    :height="360"
    :show-toolbar="false"
    :show-status-bar="false"
    :show-file-info="false"
    :allow-download="false"
    :allow-print="false"
    :allow-open="false"
    :allow-fullscreen="false"
    :allow-zoom="false"
    :allow-rotate="false"
  />
</template>
