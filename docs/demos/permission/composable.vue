<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { Button, Checkbox } from 'antdv-next'
import { setPermissions, usePermission } from '@wuhu-vue-ui/permission'

const canExport = ref(false)
const tip = ref('勾选权限后再尝试点击导出')

setPermissions(() => (canExport.value ? ['report:export'] : []))

const ActionBar = defineComponent({
  setup() {
    const { has } = usePermission()

    function handleExport() {
      tip.value = has('report:export') ? '校验通过：开始导出报表' : '无权限：操作被拦截'
    }

    return () =>
      h('div', { class: 'actions' }, [
        h(
          Button,
          { type: 'primary', disabled: !has('report:export'), onClick: handleExport },
          () => '导出报表',
        ),
        h(Button, { onClick: handleExport }, () => '脚本内校验'),
      ])
  },
})
</script>

<template>
  <div class="bar">
    <Checkbox v-model:checked="canExport">授予 report:export 权限</Checkbox>
  </div>

  <ActionBar />
  <p class="tip">{{ tip }}</p>
</template>

<style scoped>
.bar {
  margin-bottom: 12px;
}

:deep(.actions) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tip {
  margin: 10px 0 0;
  color: var(--w-color-text-secondary);
  font-size: 13px;
}
</style>
