<script setup lang="ts">
import { GradientText } from '@wuhu-vue-ui/gradient-text'
import './demo.less'
</script>

<template>
  <div class="gradient-tile">
    <GradientText
      type="radial"
      :colors="['#4f46e5', '#c026d3', '#0ea5e9']"
      :animate="true"
      :duration="4200"
      class="gradient-number"
    >
      99.9%
    </GradientText>
    <span class="gradient-caption">SLA · 过去 30 天</span>
  </div>
</template>
