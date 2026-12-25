<script setup lang="ts">
import { vRipple } from '@wuhu-vue-ui/ripple'
import './demo.less'
</script>

<template>
  <div class="ripple-demo">
    <div
      v-ripple="{ trigger: 'click', color: 'rgba(79, 70, 229, 0.18)' }"
      class="ripple-demo__surface"
    >
      点击这块卡片查看波纹
    </div>
    <p class="ripple-demo__hint">
      指令会为元素补充 <code>position: relative</code> 与
      <code>overflow: hidden</code>，卸载时恢复原值。
    </p>
  </div>
</template>
