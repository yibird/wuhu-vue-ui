<script setup lang="ts">
import { vRipple } from '@wuhu-vue-ui/ripple'
import './demo.less'
</script>

<template>
  <div class="ripple-demo">
    <div class="ripple-demo__row">
      <button v-ripple type="button" class="button">跟随指针</button>
      <button
        v-ripple="{ center: true, color: 'rgba(14, 165, 233, 0.32)' }"
        type="button"
        class="button"
      >
        从中心扩散
      </button>
    </div>
    <p class="ripple-demo__hint">
      设置 <code>center</code> 后波纹始终从元素中心扩散，适合图标按钮或不强调点击位置的场景。
    </p>
  </div>
</template>
