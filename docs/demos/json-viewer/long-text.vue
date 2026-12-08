<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox, RadioGroup } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'

const wordWrap = ref(false)
const maxStringLength = ref<number>(60)

const lengthOptions = [
  { label: '40', value: 40 },
  { label: '60', value: 60 },
  { label: '160（默认）', value: 160 },
  { label: '0（不截断）', value: 0 },
]

const sample = {
  summary:
    'Wuhu Vue UI JsonViewer 会在字符串长度超过 maxStringLength 时自动折叠超长文本，点击行尾“展开 / 收起”即可按需查看完整内容，避免单条长日志撑爆视口。',
  token:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ3dWh1LXZ1ZS11aSIsInJvbGUiOiJtYWludGFpbmVyIiwiaWF0IjoxNzk2NzAwMDAwfQ.signature_payload_demo_value',
  callbackUrl:
    'https://api.example.com/v2/webhooks/delivery?tenant=wuhu-ui&env=production&traceId=trc_88a71bc9201f&retry=3',
  trace: {
    message:
      'Upstream gateway completed streaming response in 18.4ms after cache revalidation across edge nodes ap-east-1a and ap-east-1b.',
  },
}
</script>

<template>
  <div class="jv-demo-stack">
    <div class="jv-demo-bar">
      <div class="demo-control">
        <span>maxStringLength</span>
        <RadioGroup
          v-model:value="maxStringLength"
          option-type="button"
          button-style="solid"
          size="small"
          :options="lengthOptions"
          class="demo-radio-group"
          aria-label="字符串截断阈值"
        />
      </div>

      <Checkbox v-model:checked="wordWrap">wordWrap（自动折行）</Checkbox>
    </div>

    <JsonViewer
      :value="sample"
      :word-wrap="wordWrap"
      :max-string-length="maxStringLength"
      height="260px"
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
</style>
