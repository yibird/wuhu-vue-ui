<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox, RadioGroup } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'

const expandDepth = ref<number>(2)
const indent = ref<number>(2)
const sortKeys = ref(false)
const quotedKeys = ref(true)
const showLineNumbers = ref(true)

const depthOptions = [
  { label: '0（折叠根）', value: 0 },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '全部展开', value: Number.POSITIVE_INFINITY },
]

const indentOptions = [
  { label: '0', value: 0 },
  { label: '2', value: 2 },
  { label: '4', value: 4 },
  { label: '6', value: 6 },
]

const sample = {
  zeta: '最后一项（用于演示 sortKeys）',
  alpha: 42,
  config: {
    retries: 3,
    cache: {
      enabled: true,
      ttlSeconds: 300,
      strategy: {
        eviction: 'lru',
        maxEntries: 2048,
      },
    },
    beta: ['one', 'two', 'three'],
  },
  owner: {
    team: 'Wuhu UI',
    active: true,
  },
}
</script>

<template>
  <div class="jv-demo-stack">
    <div class="jv-demo-bar">
      <div class="demo-control">
        <span>expandDepth</span>
        <RadioGroup
          v-model:value="expandDepth"
          option-type="button"
          button-style="solid"
          size="small"
          :options="depthOptions"
          class="demo-radio-group"
          aria-label="初始展开层级"
        />
      </div>

      <div class="demo-control">
        <span>indent</span>
        <RadioGroup
          v-model:value="indent"
          option-type="button"
          button-style="solid"
          size="small"
          :options="indentOptions"
          class="demo-radio-group"
          aria-label="缩进空格数"
        />
      </div>
    </div>

    <div class="jv-demo-checks">
      <Checkbox v-model:checked="sortKeys">sortKeys（键名排序）</Checkbox>
      <Checkbox v-model:checked="quotedKeys">quotedKeys（键名双引号）</Checkbox>
      <Checkbox v-model:checked="showLineNumbers">showLineNumbers（行号）</Checkbox>
    </div>

    <JsonViewer
      :value="sample"
      :expand-depth="expandDepth"
      :indent="indent"
      :sort-keys="sortKeys"
      :quoted-keys="quotedKeys"
      :show-line-numbers="showLineNumbers"
      height="320px"
    />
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

.jv-demo-checks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
}
</style>
