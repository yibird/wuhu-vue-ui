<script setup lang="ts">
import { ResizeContainer } from '@wuhu-vue-ui/resize-container'
</script>

<template>
  <div class="row">
    <ResizeContainer v-slot="{ width, height }" box="content-box" class="box">
      <span>content-box（不含 padding 与 border）</span>
      <strong>{{ Math.round(width) }} × {{ Math.round(height) }}</strong>
    </ResizeContainer>

    <ResizeContainer v-slot="{ width, height }" box="border-box" class="box">
      <span>border-box（包含 padding 与 border）</span>
      <strong>{{ Math.round(width) }} × {{ Math.round(height) }}</strong>
    </ResizeContainer>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.box {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  width: 240px;
  height: 100px;
  padding: 16px;
  border: 4px solid var(--w-color-primary);
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-size: 12px;
}

.box strong {
  color: var(--w-color-primary);
  font-size: 16px;
  font-family: var(--w-font-family-mono);
}
</style>
