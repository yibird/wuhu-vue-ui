<script setup lang="ts">
import { ref } from 'vue'
import { JsonViewer, type JsonViewerTheme } from '@wuhu-vue-ui/json-viewer'
import DemoCard from '../components/demo-card.vue'

const value = ref({
  id: 'wuhu-001',
  name: 'Wuhu Vue UI',
  version: '0.0.1',
  homepage: 'https://github.com/yibird/wuhu-vue-ui',
  features: ['scrollbar', 'command-menu', 'gantt', 'json-viewer'],
  meta: {
    stars: 1286,
    active: true,
    deprecated: null,
    tags: ['vue3', 'typescript', 'monorepo'],
    maintainer: {
      team: 'Wuhu UI',
      license: 'MIT',
    },
  },
})

const theme = ref<JsonViewerTheme>('auto')
const indent = ref(2)
const sortKeys = ref(false)
const jsonString =
  '{"service":"gateway","healthy":true,"latencyMs":18.4,"endpoints":["/api/v1/health","/api/v1/metrics"]}'

const largeData = ref({
  dataset: 'metrics-snapshot',
  total: 1000,
  records: Array.from({ length: 1000 }, (_, index) => ({
    id: `evt_${String(index + 1).padStart(4, '0')}`,
    region: ['cn-east', 'cn-north', 'us-west', 'eu-central'][index % 4],
    status: index % 17 === 0 ? 'warn' : 'ok',
    latencyMs: Math.round((8 + (index % 35) * 1.7) * 10) / 10,
    cached: index % 3 === 0,
  })),
})

function cycleTheme() {
  theme.value = theme.value === 'auto' ? 'dark' : theme.value === 'dark' ? 'light' : 'auto'
}

function refresh() {
  value.value = {
    ...value.value,
    meta: {
      ...value.value.meta,
      stars: Math.round(1000 + Math.random() * 500),
    },
  }
}
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="交互式 JSON 查看器"
      description="零 Monaco 依赖，内置搜索定位、节点折叠、路径面包屑、一键复制与亮/暗模式。"
      wide
    >
      <div class="json-viewer-demo__toolbar">
        <button type="button" class="button button--ghost button--small" @click="cycleTheme">
          主题：{{ theme }}
        </button>
        <button
          type="button"
          class="button button--ghost button--small"
          @click="indent = indent === 2 ? 4 : 2"
        >
          缩进：{{ indent }}
        </button>
        <button
          type="button"
          class="button button--ghost button--small"
          @click="sortKeys = !sortKeys"
        >
          键排序：{{ sortKeys ? '开' : '关' }}
        </button>
        <button type="button" class="button button--primary button--small" @click="refresh">
          刷新数据
        </button>
      </div>

      <JsonViewer
        v-model:theme="theme"
        :value="value"
        :indent="indent"
        :sort-keys="sortKeys"
        height="360px"
      />
    </DemoCard>

    <DemoCard
      title="JSON 字符串与亮色 / 暗色对照"
      description="自动解析 JSON 字符串；可独立指定亮色或暗色主题。"
      wide
    >
      <div class="json-viewer-demo__pair">
        <JsonViewer :value="jsonString" theme="light" height="260px" />
        <JsonViewer :value="jsonString" theme="dark" height="260px" />
      </div>
    </DemoCard>

    <DemoCard
      title="大数据集虚拟滚动（1,000 条记录）"
      description="展开 1,000 条嵌套对象（6,000+ 行）时自动启用虚拟滚动，保持流畅帧率。"
      wide
    >
      <JsonViewer :value="largeData" :expand-depth="2" height="320px" />
    </DemoCard>
  </div>
</template>

<style scoped>
.json-viewer-demo__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.json-viewer-demo__pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}
</style>
