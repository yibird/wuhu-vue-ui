<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { ResizeContainer } from '@wuhu-vue-ui/resize-container'

const resizeRef = ref<InstanceType<typeof ResizeContainer> | null>(null)
const wide = ref(false)
const listening = ref(true)
const log = ref('immediate="false"，挂载时未自动触发 resize')

function readNow() {
  const result = resizeRef.value?.getSize()
  if (result) log.value = `getSize() => ${Math.round(result.width)} × ${Math.round(result.height)}`
}

function toggleObserve() {
  if (listening.value) {
    resizeRef.value?.stop()
    listening.value = false
    log.value = '已 stop()，切换宽度不会触发 resize'
  } else {
    resizeRef.value?.start()
    listening.value = true
    log.value = '已 start()，恢复监听'
  }
}
</script>

<template>
  <div class="bar">
    <Button @click="wide = !wide">切换宽度</Button>
    <Button @click="readNow">getSize()</Button>
    <Button @click="toggleObserve">{{ listening ? 'stop()' : 'start()' }}</Button>
  </div>

  <ResizeContainer
    ref="resizeRef"
    v-slot="{ width, height }"
    :immediate="false"
    class="target"
    :style="{ width: wide ? '360px' : '220px' }"
    @resize="
      ({ width: w, height: h }) => (log = `触发 resize => ${Math.round(w)} × ${Math.round(h)}`)
    "
  >
    <strong>{{ Math.round(width) }} × {{ Math.round(height) }}</strong>
  </ResizeContainer>

  <p class="tip">{{ log }}</p>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.target {
  padding: 16px;
  border: 1px dashed var(--w-color-border-strong);
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-family: var(--w-font-family-mono);
  transition: width 200ms ease;
}

.tip {
  margin: 8px 0 0;
  color: var(--w-color-text-secondary);
  font-size: 12px;
}
</style>
