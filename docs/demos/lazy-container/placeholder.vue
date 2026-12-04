<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { LazyContainer } from '@wuhu-vue-ui/lazy-container'

const scrollBox = ref<HTMLElement | null>(null)
const key = ref(0)

function reset() {
  key.value += 1
  scrollBox.value?.scrollTo({ top: 0 })
}
</script>

<template>
  <div class="bar">
    <Button @click="scrollBox?.scrollTo({ top: 300, behavior: 'smooth' })"> 滚到占位区 </Button>
    <Button @click="reset">重新挂载</Button>
  </div>

  <div ref="scrollBox" class="scroll-box">
    <div class="spacer">向下滚动触发内容替换占位 ↓</div>
    <LazyContainer :key="key" :root="scrollBox">
      <div class="loaded">真实内容已挂载（滚回顶部也不会退回占位）</div>
      <template #placeholder="{ hasEntered }">
        <div class="skeleton">占位骨架屏（hasEntered: {{ hasEntered }}）</div>
      </template>
    </LazyContainer>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.scroll-box {
  height: 160px;
  overflow-y: auto;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
  padding: 12px;
}

.spacer {
  display: grid;
  place-items: center;
  height: 220px;
  color: var(--w-color-text-tertiary);
  font-size: 13px;
}

.skeleton {
  padding: 20px;
  border: 1px dashed var(--w-color-primary);
  border-radius: 8px;
  background: var(--w-color-primary-soft);
  color: var(--w-color-primary);
  font-size: 13px;
}

.loaded {
  padding: 20px;
  border-radius: 8px;
  background: var(--w-color-success-soft);
  color: var(--w-color-success);
  font-size: 13px;
}
</style>
