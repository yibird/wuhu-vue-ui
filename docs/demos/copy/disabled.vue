<script setup lang="ts">
import { Copy } from '@wuhu-vue-ui/copy'
import './demo.less'
</script>

<template>
  <div class="copy-demo">
    <div class="copy-demo__code">
      <span>只读内容</span>
      <code>readonly-value</code>
    </div>
    <Copy :text="() => 'readonly-value'" disabled>不可复制</Copy>
  </div>
</template>
