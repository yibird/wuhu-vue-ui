<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { Button, RadioGroup, Select, Upload } from 'antdv-next'
import type { RadioChangeEvent, UploadProps } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import type { FileViewerReadyEvent } from '@wuhu-vue-ui/file-viewer'
import { fileSamples, type FileSampleId } from './shared'
import './demo.less'

const { isDark } = useDocsTheme()
const activeSample = ref<FileSampleId>('sample.docx')
const uploadedFile = ref<File | null>(null)
const locale = ref<'en' | 'zh-CN'>('en')
const watermark = ref(false)
const readyInfo = ref('')

const activeInfo = computed(
  () => fileSamples.find((sample) => sample.id === activeSample.value) ?? fileSamples[0],
)
const source = computed(() => (uploadedFile.value ? '' : `/samples/${activeSample.value}`))
const fileName = computed(() => uploadedFile.value?.name ?? activeSample.value)
const displayName = computed(() =>
  uploadedFile.value
    ? uploadedFile.value.name
    : `${activeInfo.value.label} · ${activeInfo.value.extension}`,
)
const markdownOptions = { markdown: { baseUrl: '/samples/' } }
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))
const sampleOptions = fileSamples.map((sample) => ({ label: sample.label, value: sample.id }))
const localeOptions = [
  { label: 'English', value: 'en' },
  { label: '简体中文', value: 'zh-CN' },
]

function handleSampleChange(event: RadioChangeEvent) {
  activeSample.value = event.target.value as FileSampleId
  uploadedFile.value = null
  readyInfo.value = ''
}

const beforeUpload: UploadProps['beforeUpload'] = (file) => {
  uploadedFile.value = file
  readyInfo.value = ''
  return false
}

function handleReady(event: FileViewerReadyEvent) {
  const pages =
    event.pageCount > 0
      ? `${event.pageCount} page${event.pageCount === 1 ? '' : 's'}`
      : 'single view'
  readyInfo.value = `${event.meta.label} · ${pages} · ${event.capabilities.paged ? 'paged' : 'continuous'}`
}
</script>

<template>
  <article class="viewer-card">
    <div class="viewer-card__controls">
      <RadioGroup
        :value="uploadedFile ? undefined : activeSample"
        option-type="button"
        button-style="solid"
        size="small"
        :options="sampleOptions"
        class="demo-radio-group"
        aria-label="示例文件"
        @change="handleSampleChange"
      />

      <div class="viewer-card__controls-right">
        <label class="demo-control">
          <span>Locale</span>
          <Select
            v-model:value="locale"
            size="small"
            :options="localeOptions"
            style="width: 120px"
          />
        </label>
        <Button :type="watermark ? 'primary' : 'default'" @click="watermark = !watermark">
          水印
        </Button>
        <Upload :show-upload-list="false" :before-upload="beforeUpload">
          <Button>打开本地文件</Button>
        </Upload>
      </div>
    </div>

    <FileViewer
      :src="source"
      :file="uploadedFile"
      :name="fileName"
      :locale="locale"
      :theme="viewerTheme"
      :options="markdownOptions"
      :watermark="watermark ? 'WUHU UI · PREVIEW' : ''"
      height="600px"
      @ready="handleReady"
    />

    <div class="viewer-card__footer">
      <span>
        当前预览
        <strong>{{ displayName }}</strong>
      </span>
      <span class="hint">
        {{ readyInfo || '选择一个样例或上传本地文件，渲染器会自动按需加载。' }}
      </span>
    </div>
  </article>
</template>
