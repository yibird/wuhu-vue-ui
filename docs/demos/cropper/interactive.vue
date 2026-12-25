<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { Cropper } from '@wuhu-vue-ui/cropper'
import type { CropperExpose } from '@wuhu-vue-ui/cropper'
import './demo.less'

const cropperRef = ref<CropperExpose | null>(null)
const preview = ref('')
const exporting = ref(false)
const aspectRatio = ref<number>()
const aspectOptions: { label: string; value: number | undefined }[] = [
  { label: '自由', value: undefined },
  { label: '1:1', value: 1 },
  { label: '16:9', value: 16 / 9 },
  { label: '4:3', value: 4 / 3 },
]

async function exportCrop() {
  if (!cropperRef.value || exporting.value) return
  exporting.value = true
  try {
    preview.value = (await cropperRef.value.getCroppedDataUrl({ type: 'image/png' })) ?? ''
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="cropper-demo">
    <div class="cropper-demo__stage">
      <Cropper
        ref="cropperRef"
        src="/samples/banner.png"
        :height="380"
        :aspect-ratio="aspectRatio"
        :initial-coverage="0.72"
        :toolbar="false"
      >
        <template #default="{ ready, zoomIn, zoomOut, rotateLeft, rotateRight, reset }">
          <div class="cropper-toolbar">
            <button type="button" :disabled="!ready" aria-label="缩小" @click="zoomOut">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </button>
            <button type="button" :disabled="!ready" aria-label="放大" @click="zoomIn">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <button type="button" :disabled="!ready" aria-label="向左旋转" @click="rotateLeft">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
            <button type="button" :disabled="!ready" aria-label="向右旋转" @click="rotateRight">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
            </button>
            <button type="button" :disabled="!ready" @click="reset">重置</button>
          </div>
        </template>
      </Cropper>

      <div class="cropper-demo__aspects">
        <Button
          v-for="option in aspectOptions"
          :key="option.label"
          :type="aspectRatio === option.value ? 'primary' : 'default'"
          @click="aspectRatio = option.value"
        >
          {{ option.label }}
        </Button>
      </div>
    </div>

    <aside class="cropper-demo__side">
      <span class="cropper-demo__label">导出预览</span>
      <div class="cropper-preview">
        <img v-if="preview" :src="preview" alt="裁剪结果" />
        <span v-else>点击下方按钮生成</span>
      </div>
      <Button type="primary" :disabled="exporting" @click="exportCrop">
        {{ exporting ? '导出中…' : '导出 PNG' }}
      </Button>
    </aside>
  </div>
</template>
