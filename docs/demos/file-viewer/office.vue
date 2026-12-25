<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { RadioGroup } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))

const documents = [
  { id: 'sample.docx', label: 'Word', extension: 'DOCX' },
  { id: 'sample.xlsx', label: 'Excel', extension: 'XLSX' },
  { id: 'sample.pptx', label: 'PowerPoint', extension: 'PPTX' },
] as const

const active = ref<(typeof documents)[number]['id']>('sample.docx')
const documentOptions = documents.map((document) => ({
  label: document.label,
  value: document.id,
}))

const options = {
  office: {
    pageSize: 'a4' as const,
    maxPages: 50,
    maxRows: 200,
    showGrid: true,
    showSheetTabs: true,
  },
}
</script>

<template>
  <article class="viewer-card">
    <div class="viewer-card__controls">
      <RadioGroup
        v-model:value="active"
        option-type="button"
        button-style="solid"
        size="small"
        :options="documentOptions"
        class="demo-radio-group"
        aria-label="Office 文档"
      />
      <span class="hint">Office 完全在浏览器内解析，不依赖服务端</span>
    </div>

    <FileViewer
      :src="`/samples/${active}`"
      :name="active"
      :theme="viewerTheme"
      :options="options"
      height="560px"
    />
  </article>
</template>
