<script setup lang="ts">
import { GradientText } from '@wuhu-vue-ui/gradient-text'
import './demo.less'
</script>

<template>
  <div class="gradient-showcase gradient-showcase--dark">
    <GradientText
      :colors="['#818cf8', '#e879f9', '#38bdf8']"
      :animate="true"
      :duration="5000"
      :angle="110"
      class="gradient-title"
    >
      Make it memorable.
    </GradientText>
    <p>渐变完全由 CSS 生成，不依赖图片资源。</p>
  </div>
</template>
