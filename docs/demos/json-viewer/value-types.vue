<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Input, RadioGroup } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'

type DataCase = 'jsonString' | 'rawText' | 'circular' | 'bigint' | 'emptyText' | 'emptySlot'

const activeCase = ref<DataCase>('jsonString')
const customEmptyText = ref('暂无接口响应数据，请先发起请求')

const caseOptions = [
  { label: 'JSON 字符串', value: 'jsonString' },
  { label: '非法 JSON（纯文本）', value: 'rawText' },
  { label: '循环引用', value: 'circular' },
  { label: 'BigInt / 原始值', value: 'bigint' },
  { label: 'emptyText', value: 'emptyText' },
  { label: '#empty 插槽', value: 'emptySlot' },
]

function createCircularSample() {
  const node: Record<string, unknown> = {
    name: 'root-context',
    status: 'connected',
    meta: { retries: 2 },
  }
  node.self = node
  return node
}

const circularSample = createCircularSample()

const currentValue = computed<unknown>(() => {
  switch (activeCase.value) {
    case 'jsonString':
      return '{"service":"billing","currency":"CNY","amount":128.5,"paid":true,"items":["pro-plan","extra-seats"]}'
    case 'rawText':
      return '[2026-12-08 14:20:01] WARN upstream timeout\nretry=1 endpoint=/v2/charge\nraw payload: { invalid json without quotes }'
    case 'circular':
      return circularSample
    case 'bigint':
      return {
        snowflakeId: BigInt('90071992547409931234'),
        count: 0,
        ratio: 0.998,
        verified: false,
        note: null,
      }
    case 'emptyText':
    case 'emptySlot':
      return undefined
  }
})
</script>

<template>
  <div class="jv-types-demo">
    <RadioGroup
      v-model:value="activeCase"
      option-type="button"
      button-style="solid"
      size="small"
      :options="caseOptions"
      class="demo-radio-group"
      aria-label="切换数据样例"
    />

    <div v-if="activeCase === 'emptyText'" class="jv-types-demo__input">
      <span class="hint">自定义 emptyText：</span>
      <Input v-model:value="customEmptyText" size="small" style="max-width: 300px" />
    </div>

    <JsonViewer v-if="activeCase === 'emptySlot'" :value="currentValue" height="240px">
      <template #empty>
        <div class="jv-types-demo__empty">
          <strong>尚未加载响应体</strong>
          <span>可通过 #empty 插槽自定义空状态与引导操作</span>
          <Button size="small" type="primary" @click="activeCase = 'jsonString'">
            载入示例 JSON
          </Button>
        </div>
      </template>
    </JsonViewer>

    <JsonViewer v-else :value="currentValue" :empty-text="customEmptyText" height="240px" />
  </div>
</template>

<style lang="less">
.jv-types-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__input {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;

    .hint {
      margin: 0;
    }
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    color: var(--w-color-text-secondary);
    font-size: 12.5px;
    text-align: center;

    strong {
      color: var(--w-color-text);
      font-size: 13.5px;
      font-weight: 600;
    }
  }
}
</style>
