<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Button, Tag } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'

const copiedHint = ref('')
let copiedTimer: number | undefined

const payload = {
  traceId: 'trc_20261208_0091',
  status: 200,
  durationMs: 21.4,
  user: {
    id: 'u_1042',
    role: 'admin',
    permissions: ['read:orders', 'write:config', 'audit:logs'],
  },
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'x-cache': 'HIT',
  },
}

async function handleCustomCopy(copyFn: () => Promise<boolean>) {
  const ok = await copyFn()
  if (copiedTimer !== undefined) window.clearTimeout(copiedTimer)
  copiedHint.value = ok ? '已复制完整 JSON' : '复制失败'
  copiedTimer = window.setTimeout(() => {
    copiedTimer = undefined
    copiedHint.value = ''
  }, 1600)
}

onBeforeUnmount(() => {
  if (copiedTimer !== undefined) {
    window.clearTimeout(copiedTimer)
    copiedTimer = undefined
  }
})
</script>

<template>
  <JsonViewer :value="payload" :expand-depth="2" height="290px">
    <template #toolbar="{ theme, nodeCount, expandAll, collapseAll, toggleTheme, copy }">
      <div class="jv-custom-toolbar">
        <div class="jv-custom-toolbar__meta">
          <Tag color="green">200 OK</Tag>
          <span class="jv-custom-toolbar__title">GET /api/v2/session</span>
          <span class="jv-custom-toolbar__badge">{{ nodeCount }} 节点</span>
          <span v-if="copiedHint" class="jv-custom-toolbar__hint">{{ copiedHint }}</span>
        </div>

        <div class="jv-custom-toolbar__actions">
          <Button size="small" @click="expandAll()">全部展开</Button>
          <Button size="small" @click="collapseAll(1)">仅展开根</Button>
          <Button size="small" @click="toggleTheme">
            {{ theme === 'dark' ? '切至亮色' : '切至暗色' }}
          </Button>
          <Button size="small" type="primary" @click="handleCustomCopy(copy)">复制响应</Button>
        </div>
      </div>
    </template>
  </JsonViewer>
</template>

<style lang="less">
.jv-custom-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  width: 100%;

  &__meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  &__title {
    color: var(--w-json-viewer-text);
    font-family: var(--w-json-viewer-font-mono);
    font-size: 12px;
    font-weight: 600;
  }

  &__badge {
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--w-json-viewer-primary-soft);
    color: var(--w-json-viewer-primary);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  &__hint {
    color: var(--w-json-viewer-success);
    font-size: 11.5px;
    font-weight: 500;
  }

  &__actions {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }
}
</style>
