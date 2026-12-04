<script setup lang="ts">
import { ref } from 'vue'
import { ResizeContainer } from '@wuhu-vue-ui/resize-container'

const boxWidth = ref(360)
const instantCount = ref(0)
const debouncedCount = ref(0)
</script>

<template>
  <label class="slider">
    <span>容器宽度：{{ boxWidth }}px</span>
    <input v-model.number="boxWidth" type="range" min="200" max="520" />
  </label>

  <div class="stack" :style="{ width: `${boxWidth}px` }">
    <ResizeContainer v-slot="{ width }" class="card" @resize="instantCount += 1">
      <span>debounce="0"</span>
      <strong>{{ Math.round(width) }}px · 触发 {{ instantCount }} 次</strong>
    </ResizeContainer>

    <ResizeContainer v-slot="{ width }" :debounce="300" class="card" @resize="debouncedCount += 1">
      <span>debounce="300"</span>
      <strong>{{ Math.round(width) }}px · 触发 {{ debouncedCount }} 次</strong>
    </ResizeContainer>
  </div>
</template>

<style scoped>
.slider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 13px;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 100%;
}

.card {
  display: flex;
  justify-content: space-between;
  padding: 12px 14px;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-size: 13px;
}
</style>
