<script setup lang="ts">
import { ref } from 'vue'
import { Button, CheckboxGroup } from 'antdv-next'
import { setPermissions, vPermission } from '@wuhu-vue-ui/permission'

const owned = ref<string[]>(['user:read'])
const options = ['user:read', 'user:write', 'user:delete']

setPermissions(owned)
</script>

<template>
  <div class="bar">
    <CheckboxGroup v-model:value="owned" :options="options" />
  </div>

  <div class="actions">
    <Button v-permission="'user:read'">查看用户（字符串）</Button>
    <Button v-permission="['user:read', 'user:write']" type="primary">编辑用户（数组 all）</Button>
    <Button v-permission="{ value: ['user:write', 'user:delete'], mode: 'any' }" danger>
      管理用户（对象 any）
    </Button>
  </div>
</template>

<style scoped>
.bar {
  margin-bottom: 12px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
