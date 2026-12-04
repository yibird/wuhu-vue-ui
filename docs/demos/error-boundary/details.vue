<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { Button } from 'antdv-next'
import { ErrorBoundary } from '@wuhu-vue-ui/error-boundary'

const broken = ref(false)
const showDetails = ref(true)
const showReset = ref(true)

const CrashChild = defineComponent({
  props: { broken: Boolean },
  setup(props) {
    return () => {
      if (props.broken) throw new Error('TypeError: Cannot read properties of undefined')
      return h('div', { class: 'ok' }, '图表模块运行正常')
    }
  },
})
</script>

<template>
  <div class="bar">
    <Button danger @click="broken = true">触发错误</Button>
    <label><input v-model="showDetails" type="checkbox" /> showDetails</label>
    <label><input v-model="showReset" type="checkbox" /> showReset</label>
  </div>

  <ErrorBoundary
    title="图表加载失败"
    description="请检查数据源配置后重试。"
    reset-text="立即重试"
    :show-details="showDetails"
    :show-reset="showReset"
    @reset="broken = false"
  >
    <CrashChild :broken="broken" />
  </ErrorBoundary>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
  font-size: 13px;
}

.ok {
  padding: 16px;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-size: 13px;
}
</style>
