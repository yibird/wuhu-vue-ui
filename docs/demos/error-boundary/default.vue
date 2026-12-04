<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { Button } from 'antdv-next'
import { ErrorBoundary } from '@wuhu-vue-ui/error-boundary'

const broken = ref(false)

const CrashChild = defineComponent({
  props: { broken: Boolean },
  setup(props) {
    return () => {
      if (props.broken) throw new Error('渲染失败：数据格式异常')
      return h('div', { class: 'ok' }, '子组件运行正常')
    }
  },
})
</script>

<template>
  <Button danger style="margin-bottom: 10px" @click="broken = true">触发渲染错误</Button>

  <ErrorBoundary @reset="broken = false">
    <CrashChild :broken="broken" />
  </ErrorBoundary>
</template>

<style scoped>
.ok {
  padding: 16px;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-size: 13px;
}
</style>
