<script setup lang="ts">
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'

const value = {
  id: 'wuhu-001',
  name: 'Wuhu Vue UI',
  version: '0.0.1',
  features: ['scrollbar', 'command-menu', 'gantt', 'json-viewer'],
  author: {
    name: 'Wuhu',
    homepage: 'https://github.com/yibird/wuhu-vue-ui',
  },
  active: true,
  deprecated: null,
  stars: 1286,
}
</script>

<template>
  <JsonViewer :value="value" height="340px" />
</template>
