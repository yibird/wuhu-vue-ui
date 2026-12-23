<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { SliderCaptcha } from '@wuhu-vue-ui/slider-captcha'
import type { SliderCaptchaFailEvent, SliderCaptchaSuccessEvent } from '@wuhu-vue-ui/slider-captcha'

const captchaRef = ref<InstanceType<typeof SliderCaptcha> | null>(null)
const message = ref('向右拖动滑块到最右侧即可完成验证')

function handleSuccess(event: SliderCaptchaSuccessEvent) {
  message.value = `验证通过 · 用时 ${event.duration}ms`
}

function handleFail(event: SliderCaptchaFailEvent) {
  message.value = `未拖到最右侧 · 距离终点 ${Math.round(event.target.x - event.offset)}px`
}

function handleReset() {
  captchaRef.value?.reset()
  message.value = '已重置，请重新向右拖动到最右侧'
}
</script>

<template>
  <div class="slider-only-demo">
    <SliderCaptcha ref="captchaRef" mode="slider" @success="handleSuccess" @fail="handleFail" />
    <div class="slider-only-demo__footer">
      <span class="hint">{{ message }}</span>
      <Button @click="handleReset">重置</Button>
    </div>
  </div>
</template>

<style scoped>
.slider-only-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.slider-only-demo__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.slider-only-demo__footer .hint {
  margin: 0;
}
</style>
