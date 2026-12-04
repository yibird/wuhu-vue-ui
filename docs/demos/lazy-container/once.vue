<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { LazyContainer } from '@wuhu-vue-ui/lazy-container'

const scrollBox = ref<HTMLElement | null>(null)
const key = ref(0)
const enterCount = ref(0)
const leaveCount = ref(0)

function reset() {
  key.value += 1
  enterCount.value = 0
  leaveCount.value = 0
  scrollBox.value?.scrollTo({ top: 0 })
}
</script>

<template>
  <div class="bar">
    <span>enter: {{ enterCount }} 次 · leave: {{ leaveCount }} 次</span>
    <Button @click="reset">重置</Button>
  </div>

  <div ref="scrollBox" class="scroll-box">
    <div class="spacer">上下反复滚动，观察计数变化 ↓</div>
    <LazyContainer
      :key="key"
      :root="scrollBox"
      once
      @enter="enterCount += 1"
      @leave="leaveCount += 1"
    >
      <div class="card">首次进入后已断开观察，再滚出也不会触发 leave</div>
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
  height: 150px;
  overflow-y: auto;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
  padding: 12px;
}

.spacer {
  display: grid;
  place-items: center;
  height: 200px;
  color: var(--w-color-text-tertiary);
  font-size: 13px;
}

.card {
  padding: 16px;
  border-radius: 8px;
  background: var(--w-color-primary-soft);
  color: var(--w-color-primary);
  font-size: 13px;
}
</style>
