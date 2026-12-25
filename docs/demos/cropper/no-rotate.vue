<script setup lang="ts">
import { Cropper } from '@wuhu-vue-ui/cropper'
</script>

<template>
  <Cropper
    src="/samples/banner.png"
    :height="280"
    :toolbar="{ rotatable: false }"
    :initial-coverage="0.7"
  />
</template>
