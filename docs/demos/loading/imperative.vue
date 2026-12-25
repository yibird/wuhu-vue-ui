<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { createLoading, destroyLoading } from '@wuhu-vue-ui/loading'
import type { LoadingInstance } from '@wuhu-vue-ui/loading'

const instance = ref<LoadingInstance | null>(null)
let closeTimer: number | undefined

function clearCloseTimer() {
  if (closeTimer !== undefined) {
    window.clearTimeout(closeTimer)
    closeTimer = undefined
  }
}

function show() {
  clearCloseTimer()
  instance.value?.destroy()
  const current = createLoading({
    animation: 'spinner',
    title: '正在保存',
    description: '命令式实例，1.6 秒后自动调用 close()。',
  })
  instance.value = current
  closeTimer = window.setTimeout(() => {
    closeTimer = undefined
    if (instance.value === current) current.close()
  }, 1600)
}

function destroy() {
  clearCloseTimer()
  if (instance.value) destroyLoading(instance.value)
  instance.value = null
}

onBeforeUnmount(destroy)
</script>

<template>
  <div class="loading-demo__actions">
    <button type="button" class="loading-demo__button" @click="show">createLoading()</button>
    <button type="button" class="loading-demo__button loading-demo__button--ghost" @click="destroy">
      destroyLoading()
    </button>
  </div>
</template>

<style scoped>
.loading-demo__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.loading-demo__button {
  padding: 8px 16px;
  border: 1px solid var(--w-color-primary, #4f46e5);
  border-radius: var(--w-radius-md, 8px);
  background: var(--w-color-primary, #4f46e5);
  color: #fff;
  font: inherit;
  cursor: pointer;
}

.loading-demo__button--ghost {
  background: transparent;
  color: var(--w-color-primary, #4f46e5);
}
</style>
