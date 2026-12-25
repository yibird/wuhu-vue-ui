<script setup lang="ts">
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
</script>

<template>
  <FileViewer
    src="/samples/code.ts"
    name="code.ts"
    theme="light"
    :theme-vars="{ '--w-file-viewer-primary': '#059669', '--w-file-viewer-radius': '10px' }"
    :height="300"
    :show-toolbar="false"
    :show-status-bar="false"
    :show-file-info="false"
    :allow-download="false"
    :allow-print="false"
    :allow-open="false"
    :allow-fullscreen="false"
  />
</template>
