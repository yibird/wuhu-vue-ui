<script setup lang="ts">
import { computed, ref } from 'vue'
import { RadioGroup } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'
import type { JsonViewerClasses, JsonViewerStyles } from '@wuhu-vue-ui/json-viewer'

type StylePreset = 'default' | 'large' | 'compact'

const preset = ref<StylePreset>('large')

const presetOptions = [
  { label: '默认（15px）', value: 'default' },
  { label: '大字号阅读（18px）', value: 'large' },
  { label: '紧凑终端风（13px）', value: 'compact' },
]

const sample = {
  component: 'JsonViewer',
  styling: {
    semanticClasses: ['root', 'toolbar', 'search', 'body', 'row', 'gutter', 'status'],
    semanticStyles: true,
    defaultFontSize: '15px',
  },
  features: ['zero-monaco', 'virtual-scroll', 'light-dark'],
}

const semanticClasses = computed<JsonViewerClasses | undefined>(() => {
  if (preset.value === 'compact') {
    return {
      root: 'jv-styled-demo__terminal',
      toolbar: 'jv-styled-demo__terminal-bar',
      status: 'jv-styled-demo__terminal-status',
    }
  }
  return undefined
})

const semanticStyles = computed<JsonViewerStyles | undefined>(() => {
  if (preset.value === 'large') {
    return {
      root: { borderRadius: '16px' },
      toolbar: { paddingInline: '14px' },
      search: { borderRadius: '999px' },
      body: { fontSize: '18px' },
      status: { fontSize: '12.5px', minHeight: '34px' },
    }
  }
  if (preset.value === 'compact') {
    return {
      root: {
        borderRadius: '8px',
        '--w-json-viewer-font-size': '13px',
        '--w-json-viewer-row-height': '24px',
      },
      body: { paddingBlock: '6px' },
      gutter: { opacity: '0.72' },
    }
  }
  return undefined
})
</script>

<template>
  <div class="jv-styled-demo">
    <RadioGroup
      v-model:value="preset"
      option-type="button"
      button-style="solid"
      size="small"
      :options="presetOptions"
      class="demo-radio-group"
      aria-label="切换样式预设"
    />

    <JsonViewer
      :value="sample"
      :classes="semanticClasses"
      :styles="semanticStyles"
      :theme="preset === 'compact' ? 'dark' : 'auto'"
      height="290px"
    />
  </div>
</template>

<style lang="less">
.jv-styled-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__terminal {
    border-color: #334155;
    box-shadow: 0 10px 28px -12px rgba(15, 23, 42, 0.45);
  }

  &__terminal-bar {
    border-bottom-style: dashed;
  }

  &__terminal-status {
    letter-spacing: 0.02em;
  }
}
</style>
