<script setup lang="ts">
import { vRipple } from '@wuhu-vue-ui/ripple'
import './demo.less'
</script>

<template>
  <div class="ripple-demo">
    <div class="ripple-demo__row">
      <button v-ripple type="button" class="button button--primary">默认波纹</button>
      <button v-ripple type="button" class="button">从点击位置扩散</button>
    </div>
    <p class="ripple-demo__hint">默认在 pointerdown 时从指针位置扩散，松开前即可看到反馈。</p>
  </div>
</template>
