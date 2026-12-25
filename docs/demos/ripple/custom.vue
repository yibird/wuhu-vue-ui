<script setup lang="ts">
import { vRipple } from '@wuhu-vue-ui/ripple'
import './demo.less'
</script>

<template>
  <div class="ripple-demo">
    <div class="ripple-demo__row">
      <button
        v-ripple="{ color: 'rgba(79, 70, 229, 0.35)', duration: 900 }"
        type="button"
        class="button"
      >
        靛蓝 · 900ms
      </button>
      <button
        v-ripple="{ color: 'rgba(5, 150, 105, 0.32)', duration: 1200 }"
        type="button"
        class="button"
      >
        绿色 · 1200ms
      </button>
      <button
        v-ripple="{ color: 'rgba(217, 119, 6, 0.34)', duration: 500 }"
        type="button"
        class="button"
      >
        琥珀 · 500ms
      </button>
    </div>
    <p class="ripple-demo__hint">color 接受任意 CSS 颜色，duration 控制单次波纹的动画时长。</p>
  </div>
</template>
