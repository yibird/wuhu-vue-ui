<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDocsTheme } from '../use-docs-theme'
import { RadioGroup, Select } from 'antdv-next'
import { FileViewer } from '@wuhu-vue-ui/file-viewer'
import './demo.less'

const { isDark } = useDocsTheme()
const viewerTheme = computed(() => (isDark.value ? 'dark' : 'light'))

const images = [
  { id: 'banner.png', label: 'PNG 位图' },
  { id: 'diagram.svg', label: 'SVG 矢量图' },
] as const

const active = ref<(typeof images)[number]['id']>('banner.png')
const fit = ref<'contain' | 'actual'>('contain')
const background = ref<'checkerboard' | 'solid' | 'transparent'>('checkerboard')

const imageOptions = images.map((image) => ({ label: image.label, value: image.id }))
const fitOptions = [
  { label: 'contain', value: 'contain' },
  { label: 'actual', value: 'actual' },
]
const backgroundOptions = [
  { label: 'checkerboard', value: 'checkerboard' },
  { label: 'solid', value: 'solid' },
  { label: 'transparent', value: 'transparent' },
]

const options = computed(() => ({
  image: { fit: fit.value, background: background.value },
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
        :options="imageOptions"
        class="demo-radio-group"
        aria-label="图片格式"
      />

      <div class="viewer-card__controls-right">
        <label class="demo-control">
          <span>Fit</span>
          <Select v-model:value="fit" size="small" :options="fitOptions" style="width: 120px" />
        </label>
        <label class="demo-control">
          <span>Background</span>
          <Select
            v-model:value="background"
            size="small"
            :options="backgroundOptions"
            style="width: 150px"
          />
        </label>
      </div>
    </div>

    <FileViewer
      :src="`/samples/${active}`"
      :name="active"
      :theme="viewerTheme"
      :options="options"
      height="360px"
    />
  </article>
</template>
