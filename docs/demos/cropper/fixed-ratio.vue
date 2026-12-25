<script setup lang="ts">
import { Cropper } from '@wuhu-vue-ui/cropper'
</script>

<template>
  <Cropper
    src="/samples/banner.png"
    :height="280"
    :aspect-ratio="16 / 9"
    :initial-coverage="0.84"
  />
</template>
