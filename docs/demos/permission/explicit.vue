<script setup lang="ts">
import { ref } from 'vue'
import { Button, Checkbox } from 'antdv-next'
import { Permission } from '@wuhu-vue-ui/permission'

const isAdmin = ref(false)
</script>

<template>
  <div class="bar">
    <Checkbox v-model:checked="isAdmin">局部传入 admin 权限</Checkbox>
  </div>

  <Permission value="admin" :permissions="isAdmin ? ['admin'] : []">
    <Button type="primary">进入管理后台</Button>
    <template #fallback>
      <span class="denied">未传 admin，组件默认拒绝渲染</span>
    </template>
  </Permission>
</template>

<style scoped>
.bar {
  margin-bottom: 12px;
}

.denied {
  color: var(--w-color-text-tertiary);
  font-size: 13px;
}
</style>
