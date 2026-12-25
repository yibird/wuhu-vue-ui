<script setup lang="ts">
import { GradientText } from '@wuhu-vue-ui/gradient-text'
import './demo.less'
</script>

<template>
  <div class="gradient-showcase">
    <p class="gradient-inline">
      数字与状态可以无缝嵌入正文：
      <GradientText
        gradient="linear-gradient(90deg, #059669, #0ea5e9, #7c3aed)"
        :animate="true"
        :duration="6000"
      >
        +128.6%
      </GradientText>
      ，无需额外标记。
    </p>
  </div>
</template>
