<script setup lang="ts">
import { ref } from 'vue'
import { Button, Checkbox } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'

const showToolbar = ref(true)
const showStatusBar = ref(true)
const searchable = ref(true)
const copyable = ref(true)
const showThemeToggle = ref(true)

const sample = {
  requestId: 'req_9f8a21c',
  method: 'POST',
  path: '/api/v2/orders',
  status: 201,
  payload: {
    sku: 'WUHU-PRO-01',
    quantity: 2,
    tags: ['priority', 'express'],
  },
}

function applyPreset(preset: 'full' | 'embedded' | 'readonly') {
  if (preset === 'full') {
    showToolbar.value = true
    showStatusBar.value = true
    searchable.value = true
    copyable.value = true
    showThemeToggle.value = true
    return
  }
  if (preset === 'embedded') {
    showToolbar.value = false
    showStatusBar.value = false
    copyable.value = false
    return
  }
  showToolbar.value = true
  showStatusBar.value = true
  searchable.value = false
  copyable.value = false
  showThemeToggle.value = false
}
</script>

<template>
  <div class="jv-demo-stack">
    <div class="jv-demo-bar">
      <div class="demo-actions">
        <Button size="small" @click="applyPreset('full')">完整模式</Button>
        <Button size="small" @click="applyPreset('embedded')">精简内嵌</Button>
        <Button size="small" @click="applyPreset('readonly')">极简工具栏</Button>
      </div>
    </div>

    <div class="jv-demo-checks">
      <Checkbox v-model:checked="showToolbar">showToolbar</Checkbox>
      <Checkbox v-model:checked="showStatusBar">showStatusBar</Checkbox>
      <Checkbox v-model:checked="searchable" :disabled="!showToolbar">searchable</Checkbox>
      <Checkbox v-model:checked="copyable">copyable</Checkbox>
      <Checkbox v-model:checked="showThemeToggle" :disabled="!showToolbar"
        >showThemeToggle</Checkbox
      >
    </div>

    <JsonViewer
      :value="sample"
      :show-toolbar="showToolbar"
      :show-status-bar="showStatusBar"
      :searchable="searchable"
      :copyable="copyable"
      :show-theme-toggle="showThemeToggle"
      height="280px"
    />
  </div>
</template>

<style lang="less">
.jv-demo-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.jv-demo-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 18px;
}

.jv-demo-checks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
}
</style>
