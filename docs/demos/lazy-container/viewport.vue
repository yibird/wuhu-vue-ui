<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { LazyContainer } from '@wuhu-vue-ui/lazy-container'

const scrollBox = ref<HTMLElement | null>(null)
const status = ref('尚未进入视口')
const count = ref(0)

function onEnter() {
  count.value += 1
  status.value = `进入视口（第 ${count.value} 次）`
}

function onLeave() {
  status.value = '已离开视口（内容保持挂载）'
}

function scrollToBottom() {
  scrollBox.value?.scrollTo({ top: scrollBox.value.scrollHeight, behavior: 'smooth' })
}
</script>

<template>
  <div class="bar">
    <span>状态：{{ status }}</span>
    <Button @click="scrollToBottom">滚到底部</Button>
  </div>

  <div ref="scrollBox" class="scroll-box">
    <div class="spacer">向下滚动查看下方内容 ↓</div>
    <LazyContainer :root="scrollBox" @enter="onEnter" @leave="onLeave">
      <div class="card">内容已懒加载挂载</div>
    </LazyContainer>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 13px;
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

.card {
  padding: 16px;
  border-radius: 8px;
  background: var(--w-color-success-soft);
  color: var(--w-color-success);
  font-weight: 500;
}
</style>
