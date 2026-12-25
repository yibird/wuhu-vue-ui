<script setup lang="ts">
import { ref } from 'vue'
import { Copy } from '@wuhu-vue-ui/copy'
import './demo.less'

const inviteCode = 'WUHU-VUE-UI-2026'
const message = ref('默认显示图标与文字，只有图标会触发复制')

function handleSuccess(text: string) {
  message.value = `复制成功 · ${text.length} 个字符`
}
</script>

<template>
  <div class="copy-demo">
    <div class="copy-demo__code">
      <span>邀请码</span>
      <code>{{ inviteCode }}</code>
    </div>
    <Copy :text="() => inviteCode" @success="handleSuccess" />
  </div>
  <p class="hint">{{ message }}</p>
</template>
