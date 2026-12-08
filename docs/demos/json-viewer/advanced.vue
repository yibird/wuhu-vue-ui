<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'
import type { JsonViewerExpose } from '@wuhu-vue-ui/json-viewer'

const viewerRef = ref<JsonViewerExpose | null>(null)

function buildDataset(seed = 1) {
  return {
    dataset: 'metrics-snapshot',
    generatedAt: new Date().toISOString(),
    total: 1000,
    records: Array.from({ length: 1000 }, (_, index) => ({
      id: `req_${String(index + 1).padStart(4, '0')}`,
      region: ['cn-east', 'cn-north', 'us-west', 'eu-central'][(index + seed) % 4],
      status: (index + seed) % 19 === 0 ? 500 : 200,
      durationMs: Math.round((8 + ((index * 7 + seed) % 35) * 1.4) * 10) / 10,
      cached: (index + seed) % 3 === 0,
    })),
  }
}

let version = 1
const value = ref(buildDataset(version))

function refresh() {
  version += 1
  value.value = buildDataset(version)
}
</script>

<template>
  <div class="jv-large-demo">
    <div class="demo-actions">
      <Button size="small" @click="viewerRef?.expandAll()">展开全部（7,000+ 行）</Button>
      <Button size="small" @click="viewerRef?.collapseAll(2)">折叠记录项</Button>
      <Button size="small" @click="viewerRef?.search('500')">定位 500 错误</Button>
      <Button size="small" @click="refresh">刷新数据集</Button>
    </div>

    <JsonViewer ref="viewerRef" :value="value" :expand-depth="2" height="360px" />
  </div>
</template>

<style lang="less">
.jv-large-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
