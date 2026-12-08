<script setup lang="ts">
import { ref } from 'vue'
import { RadioGroup } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'
import type { JsonViewerTheme } from '@wuhu-vue-ui/json-viewer'

const activeTheme = ref<JsonViewerTheme>('auto')
const width = ref<string | number>('100%')
const height = ref<string | number>(240)

const themeOptions = [
  { label: 'auto', value: 'auto' },
  { label: 'light', value: 'light' },
  { label: 'dark', value: 'dark' },
  { label: 'vs', value: 'vs' },
  { label: 'vs-dark', value: 'vs-dark' },
]

const widthOptions = [
  { label: '100%', value: '100%' },
  { label: '480px', value: 480 },
]

const heightOptions = [
  { label: '200px', value: 200 },
  { label: '240px', value: 240 },
  { label: '320px', value: 320 },
]

const sample = {
  service: 'edge-gateway',
  region: 'ap-east-1',
  healthy: true,
  latencyMs: 14.6,
  endpoints: ['/api/v1/health', '/api/v1/metrics'],
}
</script>

<template>
  <div class="jv-demo-stack">
    <div class="jv-demo-bar">
      <div class="demo-control">
        <span>theme</span>
        <RadioGroup
          v-model:value="activeTheme"
          option-type="button"
          button-style="solid"
          size="small"
          :options="themeOptions"
          class="demo-radio-group"
          aria-label="选择主题"
        />
      </div>

      <div class="demo-control">
        <span>width</span>
        <RadioGroup
          v-model:value="width"
          option-type="button"
          button-style="solid"
          size="small"
          :options="widthOptions"
          class="demo-radio-group"
          aria-label="选择容器宽度"
        />
      </div>

      <div class="demo-control">
        <span>height</span>
        <RadioGroup
          v-model:value="height"
          option-type="button"
          button-style="solid"
          size="small"
          :options="heightOptions"
          class="demo-radio-group"
          aria-label="选择容器高度"
        />
      </div>
    </div>

    <div class="jv-demo-size-stage">
      <JsonViewer v-model:theme="activeTheme" :value="sample" :width="width" :height="height" />
    </div>

    <div class="jv-demo-pair">
      <JsonViewer :value="sample" theme="light" :show-theme-toggle="false" height="220px" />
      <JsonViewer :value="sample" theme="dark" :show-theme-toggle="false" height="220px" />
    </div>
  </div>
</template>

<style lang="less">
.jv-demo-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.jv-demo-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 18px;
}

.jv-demo-size-stage {
  overflow-x: auto;
}

.jv-demo-pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}
</style>
