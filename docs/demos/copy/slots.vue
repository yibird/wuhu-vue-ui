<script setup lang="ts">
import { ref } from 'vue'
import { Copy } from '@wuhu-vue-ui/copy'
import './demo.less'

const inviteCode = 'WUHU-VUE-UI-2026'
const message = ref('通过 prefix / suffix 插槽自定义图标两侧的内容')

function handleSuccess(text: string) {
  message.value = `复制成功 · ${text.length} 个字符`
}
</script>

<template>
  <div class="copy-demo">
    <Copy :text="() => inviteCode" @success="handleSuccess">
      <template #prefix>
        <span class="copy-demo__code">
          <span>邀请码</span>
          <code>{{ inviteCode }}</code>
        </span>
      </template>
      <template #suffix>
        <span class="copy-slots__status">仅图标可点击</span>
      </template>
    </Copy>
  </div>
  <p class="hint">{{ message }}</p>
</template>
