<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { LazyContainer } from '@wuhu-vue-ui/lazy-container'

const scrollBox = ref<HTMLElement | null>(null)
const lazyRef = ref<InstanceType<typeof LazyContainer> | null>(null)
const log = ref('监听中，上下滚动查看变化')

function stop() {
  lazyRef.value?.disconnect()
  log.value = '已调用 disconnect()，滚动不再触发事件'
}

function restart() {
  lazyRef.value?.observe()
  log.value = '已调用 observe()，恢复监听'
}
</script>

<template>
  <div class="bar">
    <Button @click="stop">disconnect()</Button>
    <Button @click="restart">observe()</Button>
    <span class="tip">{{ log }}</span>
  </div>

  <div ref="scrollBox" class="scroll-box">
    <div class="spacer">滚动测试监听是否生效 ↓</div>
    <LazyContainer
      ref="lazyRef"
      :root="scrollBox"
      @enter="log = '触发 enter'"
      @leave="log = '触发 leave'"
    >
      <template #default="{ isVisible }">
        <div class="card">当前可见：{{ isVisible }}</div>
      </template>
    </LazyContainer>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.tip {
  color: var(--w-color-text-secondary);
  font-size: 12px;
}

.scroll-box {
  height: 140px;
  overflow-y: auto;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
  padding: 12px;
}

.spacer {
  display: grid;
  place-items: center;
  height: 180px;
  color: var(--w-color-text-tertiary);
  font-size: 13px;
}

.card {
  padding: 14px;
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-size: 13px;
}
</style>
