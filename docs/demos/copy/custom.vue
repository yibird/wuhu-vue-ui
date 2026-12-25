<script setup lang="ts">
import { Copy } from '@wuhu-vue-ui/copy'
import './demo.less'

const inviteCode = 'WUHU-VUE-UI-2026'
</script>

<template>
  <Copy
    v-slot="{ copied, loading, error }"
    :text="() => inviteCode"
    :show-icon="false"
    class="copy-custom"
  >
    <span class="copy-custom__code">{{ inviteCode }}</span>
    <span class="button button--small">
      {{ loading ? '复制中…' : copied ? '已复制' : error ? '重试复制' : '自定义复制' }}
    </span>
  </Copy>
</template>
