<script setup lang="ts">
import { ref } from 'vue'
import { Button, Checkbox } from 'antdv-next'
import { ImageComparisonSlider } from '@wuhu-vue-ui/img-comparison-slider'
import './demo.less'

const position = ref(35)
const disabled = ref(false)
const presets = [0, 25, 50, 75, 100]
</script>

<template>
  <div class="comparison-custom">
    <ImageComparisonSlider
      v-model:value="position"
      before="/comparison-before.svg"
      after="/comparison-after.svg"
      aspect-ratio="16 / 7"
      :disabled="disabled"
    >
      <template #handle="{ position: value }">
        <span class="comparison-knob">{{ Math.round(value) }}%</span>
      </template>
    </ImageComparisonSlider>

    <div class="comparison-controls">
      <Button
        v-for="preset in presets"
        :key="preset"
        :type="Math.round(position) === preset ? 'primary' : 'default'"
        @click="position = preset"
      >
        {{ preset }}%
      </Button>

      <Checkbox v-model:checked="disabled" class="comparison-disabled"> 禁用拖拽与键盘 </Checkbox>

      <span class="hint">当前分割位置 {{ Math.round(position) }}%</span>
    </div>
  </div>
</template>
