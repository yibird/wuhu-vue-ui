<script setup lang="ts">
import { ref } from 'vue'
import { ImageComparisonSlider } from '@wuhu-vue-ui/img-comparison-slider'
import './demo.less'

const position = ref(56)
</script>

<template>
  <ImageComparisonSlider
    v-model:value="position"
    before="/comparison-before.svg"
    after="/comparison-after.svg"
  />
  <div class="slider-meta">
    <span>分割位置</span>
    <strong>{{ Math.round(position) }}%</strong>
    <span class="hint">使用 ← → 方向键精确调整</span>
  </div>
</template>
