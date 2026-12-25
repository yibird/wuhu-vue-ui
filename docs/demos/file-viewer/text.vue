<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { Checkbox, RadioGroup } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))

const samples = [
  { id: 'code.ts', label: 'TypeScript' },
  { id: 'data.json', label: 'JSON' },
  { id: 'table.csv', label: 'CSV' },
  { id: 'captions.srt', label: '字幕' },
  { id: 'page.html', label: 'HTML' },
] as const

const active = ref<(typeof samples)[number]['id']>('code.ts')
const lineNumbers = ref(true)
const wrap = ref(false)
const sampleOptions = samples.map((sample) => ({ label: sample.label, value: sample.id }))

const options = computed(() => ({
  text: { lineNumbers: lineNumbers.value, wrap: wrap.value },
  csv: { delimiter: ',' },
}))
</script>

<template>
  <article class="viewer-card">
    <div class="viewer-card__controls">
      <RadioGroup
        v-model:value="active"
        option-type="button"
        button-style="solid"
        size="small"
        :options="sampleOptions"
        class="demo-radio-group"
        aria-label="文本格式"
      />

      <div class="highlight-options">
        <Checkbox v-model:checked="lineNumbers">行号</Checkbox>
        <Checkbox v-model:checked="wrap">自动换行</Checkbox>
      </div>
    </div>

    <FileViewer
      :src="`/samples/${active}`"
      :name="active"
      :theme="viewerTheme"
      :options="options"
      height="420px"
    />
  </article>
</template>
