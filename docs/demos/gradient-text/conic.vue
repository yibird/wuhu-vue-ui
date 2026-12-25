<script setup lang="ts">
import { GradientText } from '@wuhu-vue-ui/gradient-text'
import './demo.less'
</script>

<template>
  <div class="gradient-tile">
    <GradientText
      type="conic"
      :colors="['#f97316', '#e11d48', '#7c3aed', '#f97316']"
      :angle="45"
      class="gradient-number"
    >
      360°
    </GradientText>
    <span class="gradient-caption">Conic gradient</span>
  </div>
</template>
