<script setup lang="ts">
import { ref } from 'vue'
import { ImageComparisonSlider } from '@wuhu-vue-ui/img-comparison-slider'
import './demo.less'

const position = ref(42)
</script>

<template>
  <div class="comparison-vertical">
    <ImageComparisonSlider
      v-model:value="position"
      before="/comparison-before.svg"
      after="/comparison-after.svg"
      direction="vertical"
      aspect-ratio="auto"
      :keyboard-step="5"
    />
  </div>
  <div class="slider-meta">
    <span>分割位置</span>
    <strong>{{ Math.round(position) }}%</strong>
    <span class="hint">↑ ↓ 每次 5%</span>
  </div>
</template>
