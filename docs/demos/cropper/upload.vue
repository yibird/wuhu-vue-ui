<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Button, Upload } from 'antdv-next'
import type { UploadProps } from 'antdv-next'
import { Cropper } from '@wuhu-vue-ui/cropper'
import type { CropperExpose } from '@wuhu-vue-ui/cropper'
import './demo.less'

const cropperRef = ref<CropperExpose | null>(null)
const imageUrl = ref('/samples/banner.png')
const fileName = ref('banner.png')
const avatarUrl = ref('')
const busy = ref(false)

let sourceUrl: string | undefined
let avatarObjectUrl: string | undefined

const beforeUpload: UploadProps['beforeUpload'] = (file) => {
  if (sourceUrl) URL.revokeObjectURL(sourceUrl)
  sourceUrl = URL.createObjectURL(file)
  imageUrl.value = sourceUrl
  fileName.value = file.name
  avatarUrl.value = ''
  return false
}

async function exportAvatar() {
  if (!cropperRef.value || busy.value) return
  busy.value = true

  try {
    const blob = await cropperRef.value.getCroppedBlob({
      width: 256,
      height: 256,
      type: 'image/png',
    })
    if (!blob) return

    if (avatarObjectUrl) URL.revokeObjectURL(avatarObjectUrl)
    avatarObjectUrl = URL.createObjectURL(blob)
    avatarUrl.value = avatarObjectUrl
  } finally {
    busy.value = false
  }
}

onBeforeUnmount(() => {
  if (sourceUrl) URL.revokeObjectURL(sourceUrl)
  if (avatarObjectUrl) URL.revokeObjectURL(avatarObjectUrl)
})
</script>

<template>
  <div class="cropper-demo">
    <div class="cropper-demo__stage">
      <Cropper
        ref="cropperRef"
        :src="imageUrl"
        :height="340"
        :aspect-ratio="1"
        :initial-coverage="0.82"
        :toolbar="false"
      >
        <template #default="{ ready, reset }">
          <div class="cropper-toolbar">
            <button type="button" :disabled="!ready" @click="reset">重置</button>
          </div>
        </template>
      </Cropper>

      <div class="cropper-demo__aspects">
        <Upload accept="image/*" :show-upload-list="false" :before-upload="beforeUpload">
          <Button>选择本地图片</Button>
        </Upload>
        <span class="hint">当前：{{ fileName }}</span>
      </div>
    </div>

    <aside class="cropper-demo__side">
      <span class="cropper-demo__label">头像预览 · 256 × 256</span>
      <img v-if="avatarUrl" :src="avatarUrl" alt="裁剪后的头像" class="cropper-avatar" />
      <div v-else class="cropper-avatar cropper-avatar--empty">待导出</div>
      <Button type="primary" :disabled="busy" @click="exportAvatar">
        {{ busy ? '导出中…' : '导出头像' }}
      </Button>
    </aside>
  </div>
</template>
