<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { Button } from 'antdv-next'
import { ErrorBoundary } from '@wuhu-vue-ui/error-boundary'

const outerRef = ref<InstanceType<typeof ErrorBoundary> | null>(null)
const innerRef = ref<InstanceType<typeof ErrorBoundary> | null>(null)
const propagate = ref(false)
const broken = ref(false)

const CrashChild = defineComponent({
  props: { broken: Boolean },
  setup(props) {
    return () => {
      if (props.broken) throw new Error('内层组件抛出异常')
      return h('div', { class: 'ok' }, '嵌套子组件运行正常')
    }
  },
})

function resetAll() {
  broken.value = false
  outerRef.value?.reset()
  innerRef.value?.reset()
}
</script>

<template>
  <div class="bar">
    <Button danger @click="broken = true">触发内层错误</Button>
    <Button @click="resetAll">手动 reset()</Button>
    <label><input v-model="propagate" type="checkbox" /> propagate（向上冒泡）</label>
  </div>

  <ErrorBoundary ref="outerRef" title="外层错误边界捕获到冒泡错误" @reset="broken = false">
    <div class="outer">
      <span class="tag">外层 ErrorBoundary</span>
      <ErrorBoundary
        ref="innerRef"
        title="内层错误边界拦截了错误"
        :propagate="propagate"
        @reset="broken = false"
      >
        <CrashChild :broken="broken" />
      </ErrorBoundary>
    </div>
  </ErrorBoundary>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  font-size: 13px;
}

.outer {
  padding: 12px;
  border: 1px dashed var(--w-color-border-strong);
  border-radius: 8px;
}

.tag {
  display: inline-block;
  margin-bottom: 8px;
  color: var(--w-color-text-tertiary);
  font-size: 12px;
}

.ok {
  padding: 14px;
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-size: 13px;
}
</style>
