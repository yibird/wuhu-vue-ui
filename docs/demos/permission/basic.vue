<script setup lang="ts">
import { ref } from 'vue'
import { Button, Checkbox } from 'antdv-next'
import { Permission, setPermissions } from '@wuhu-vue-ui/permission'

const canEdit = ref(true)
setPermissions(() => (canEdit.value ? ['doc:read', 'doc:edit'] : ['doc:read']))
</script>

<template>
  <div class="bar">
    <Checkbox v-model:checked="canEdit">授予 doc:edit 权限</Checkbox>
  </div>

  <div class="actions">
    <Permission value="doc:read">
      <Button>查看文档</Button>
    </Permission>

    <Permission value="doc:edit">
      <Button type="primary">编辑文档</Button>
      <template #fallback>
        <span class="denied">无编辑权限（fallback 插槽）</span>
      </template>
    </Permission>
  </div>
</template>

<style scoped>
.bar {
  margin-bottom: 12px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.denied {
  color: var(--w-color-text-tertiary);
  font-size: 13px;
}
</style>
