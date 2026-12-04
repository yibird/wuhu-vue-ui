<script setup lang="ts">
import { ref } from 'vue'
import { ResizeContainer } from '@wuhu-vue-ui/resize-container'

const count = ref(0)
</script>

<template>
  <ResizeContainer v-slot="{ width, height }" class="resizable" @resize="count += 1">
    <div class="inner">
      <strong>{{ Math.round(width) }} × {{ Math.round(height) }}</strong>
      <span>拖拽右下角改变尺寸（已触发 {{ count }} 次）</span>
    </div>
  </ResizeContainer>
</template>

<style scoped>
.resizable {
  width: 320px;
  height: 120px;
  min-width: 180px;
  min-height: 80px;
  max-width: 100%;
  overflow: auto;
  resize: both;
  border: 1px dashed var(--w-color-primary);
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
}

.inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 100%;
  font-size: 12px;
  color: var(--w-color-text-secondary);
}

.inner strong {
  color: var(--w-color-primary);
  font-size: 18px;
  font-family: var(--w-font-family-mono);
}
</style>
