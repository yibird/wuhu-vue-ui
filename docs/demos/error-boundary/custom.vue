<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { Button } from 'antdv-next'
import { ErrorBoundary } from '@wuhu-vue-ui/error-boundary'

const broken = ref(false)

const CrashChild = defineComponent({
  props: { broken: Boolean },
  setup(props) {
    return () => {
      if (props.broken) throw new Error('报表接口返回异常')
      return h('div', { class: 'ok' }, '报表内容渲染正常')
    }
  },
})
</script>

<template>
  <Button danger style="margin-bottom: 10px" @click="broken = true">触发错误</Button>

  <ErrorBoundary @reset="broken = false">
    <CrashChild :broken="broken" />
    <template #fallback="{ error, info, reset }">
      <div class="fallback">
        <strong>自定义降级界面</strong>
        <p>{{ error instanceof Error ? error.message : String(error) }}（阶段：{{ info }}）</p>
        <Button @click="reset">重试渲染</Button>
      </div>
    </template>
  </ErrorBoundary>
</template>

<style scoped>
.ok,
.fallback {
  padding: 16px;
  border-radius: 8px;
  font-size: 13px;
}

.ok {
  border: 1px solid var(--w-color-border);
  background: var(--w-color-surface-subtle);
}

.fallback {
  border: 1px solid var(--w-color-danger-soft);
  background: var(--w-color-danger-soft);
}

.fallback p {
  margin: 6px 0 10px;
  color: var(--w-color-text-secondary);
}
</style>
