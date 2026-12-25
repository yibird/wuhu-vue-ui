<script setup lang="ts">
import { ref } from 'vue'
import { Copy } from '@wuhu-vue-ui/copy'
import './demo.less'

const message = ref('异步取数期间按钮会进入 loading 状态')

async function copyInstallCommand() {
  await new Promise((resolve) => setTimeout(resolve, 360))
  return 'pnpm add @wuhu-vue-ui/copy'
}

function handleSuccess() {
  message.value = '安装命令已复制'
}
</script>

<template>
  <div class="copy-demo">
    <div class="copy-demo__code">
      <span>安装命令</span>
      <code>pnpm add @wuhu-vue-ui/copy</code>
    </div>
    <Copy :text="copyInstallCommand" @success="handleSuccess" />
  </div>
  <p class="hint">{{ message }}</p>
</template>
