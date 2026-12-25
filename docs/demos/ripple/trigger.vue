<script setup lang="ts">
import { vRipple } from '@wuhu-vue-ui/ripple'
import './demo.less'
</script>

<template>
  <div class="ripple-demo">
    <div class="ripple-demo__row">
      <button v-ripple type="button" class="button">pointerdown 触发</button>
      <button
        v-ripple="{ trigger: 'click', color: 'rgba(79, 70, 229, 0.3)' }"
        type="button"
        class="button button--primary"
      >
        click 触发
      </button>
    </div>
    <p class="ripple-demo__hint">
      <code>trigger: 'click'</code> 会在点击完成后触发；键盘 Enter / Space 触发的 click
      会自动从中心扩散。
    </p>
  </div>
</template>
