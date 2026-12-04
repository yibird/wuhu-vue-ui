<script setup lang="ts">
import { ref } from 'vue'
import { LazyContainer } from '@wuhu-vue-ui/lazy-container'

const scrollBox = ref<HTMLElement | null>(null)
const preloadVisible = ref(false)
const strictVisible = ref(false)
</script>

<template>
  <div ref="scrollBox" class="scroll-box">
    <div class="spacer">缓慢向下滚动，对比两种触发时机 ↓</div>

    <div class="grid">
      <LazyContainer
        :root="scrollBox"
        root-margin="60px 0px"
        @change="({ isIntersecting }) => (preloadVisible = isIntersecting)"
      >
        <div class="box" :class="{ active: preloadVisible }">
          <strong>rootMargin="60px 0px"</strong>
          <span>距离视口 60px 时提前触发：{{ preloadVisible ? '可见' : '不可见' }}</span>
        </div>
        <template #placeholder>
          <div class="box">rootMargin="60px 0px"（待触发）</div>
        </template>
      </LazyContainer>

      <LazyContainer
        :root="scrollBox"
        :threshold="0.8"
        @change="({ isIntersecting }) => (strictVisible = isIntersecting)"
      >
        <div class="box" :class="{ active: strictVisible }">
          <strong>threshold="0.8"</strong>
          <span>露出 ≥ 80% 才触发：{{ strictVisible ? '可见' : '不可见' }}</span>
        </div>
        <template #placeholder>
          <div class="box">threshold="0.8"（需露出 80%）</div>
        </template>
      </LazyContainer>
    </div>
  </div>
</template>

<style scoped>
.scroll-box {
  height: 170px;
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

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 96px;
  padding: 12px;
  border: 1px dashed var(--w-color-border);
  border-radius: 8px;
  font-size: 12px;
}

.box.active {
  border-style: solid;
  border-color: var(--w-color-success);
  background: var(--w-color-success-soft);
}
</style>
