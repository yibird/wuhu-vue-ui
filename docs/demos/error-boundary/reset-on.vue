<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { Button } from 'antdv-next'
import { ErrorBoundary } from '@wuhu-vue-ui/error-boundary'

const tab = ref<'overview' | 'broken' | 'settings'>('overview')

const TabView = defineComponent({
  props: { tab: { type: String, required: true } },
  setup(props) {
    return () => {
      if (props.tab === 'broken') throw new Error('异常页签渲染失败')
      return h('div', { class: 'panel' }, `当前页签：${props.tab}`)
    }
  },
})
</script>

<template>
  <div class="tabs">
    <Button :type="tab === 'overview' ? 'primary' : 'default'" @click="tab = 'overview'">
      概览
    </Button>
    <Button danger @click="tab = 'broken'">异常页签</Button>
    <Button :type="tab === 'settings' ? 'primary' : 'default'" @click="tab = 'settings'">
      设置
    </Button>
  </div>

  <ErrorBoundary :reset-on="tab" :show-reset="false">
    <TabView :tab="tab" />
  </ErrorBoundary>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.panel {
  padding: 16px;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
  background: var(--w-color-surface-subtle);
  font-size: 13px;
}
</style>
