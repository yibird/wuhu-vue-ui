<script setup lang="ts">
import { ref } from 'vue'
import { Button, CheckboxGroup } from 'antdv-next'
import { Permission, setPermissions } from '@wuhu-vue-ui/permission'

const owned = ref<string[]>(['order:read'])
const options = ['order:read', 'order:write', 'order:delete']

setPermissions(owned)
</script>

<template>
  <div class="bar">
    <CheckboxGroup v-model:value="owned" :options="options" />
  </div>

  <div class="rows">
    <div class="row">
      <span>mode="all"（需同时具备 read + write）：</span>
      <Permission :value="['order:read', 'order:write']" mode="all">
        <Button type="primary">编辑订单</Button>
        <template #fallback><span class="denied">未满足</span></template>
      </Permission>
    </div>

    <div class="row">
      <span>mode="any"（具备 write 或 delete 其一）：</span>
      <Permission :value="['order:write', 'order:delete']" mode="any">
        <Button danger>变更订单</Button>
        <template #fallback><span class="denied">未满足</span></template>
      </Permission>
    </div>
  </div>
</template>

<style scoped>
.bar {
  margin-bottom: 12px;
}

.rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.denied {
  color: var(--w-color-text-tertiary);
}
</style>
