<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { GradientText } from '@wuhu-vue-ui/gradient-text'
import type { GradientTextProps } from '@wuhu-vue-ui/gradient-text'
import './demo.less'

type Direction = NonNullable<GradientTextProps['animationDirection']>

const animate = ref(true)
const duration = ref(4000)
const direction = ref<Direction>('alternate')

const durations = [
  { label: '2s', value: 2000 },
  { label: '4s', value: 4000 },
  { label: '8s', value: 8000 },
]

const directions: { label: string; value: Direction }[] = [
  { label: 'normal', value: 'normal' },
  { label: 'reverse', value: 'reverse' },
  { label: 'alternate', value: 'alternate' },
  { label: 'alternate-reverse', value: 'alternate-reverse' },
]
</script>

<template>
  <div class="gradient-animation">
    <div class="gradient-animation__controls">
      <Button :type="animate ? 'primary' : 'default'" @click="animate = !animate">
        {{ animate ? '关闭动画' : '开启动画' }}
      </Button>

      <span class="gradient-animation__divider" aria-hidden="true" />

      <Button
        v-for="item in durations"
        :key="item.value"
        :type="duration === item.value ? 'primary' : 'default'"
        @click="duration = item.value"
      >
        {{ item.label }}
      </Button>

      <Button
        v-for="item in directions"
        :key="item.value"
        :type="direction === item.value ? 'primary' : 'default'"
        @click="direction = item.value"
      >
        {{ item.label }}
      </Button>

      <span class="gradient-animation__meta">
        {{ animate ? 'animating' : 'paused' }} · {{ duration }}ms · {{ direction }}
      </span>
    </div>

    <div class="gradient-showcase gradient-showcase--dark">
      <GradientText
        :colors="['#818cf8', '#e879f9', '#38bdf8']"
        :animate="animate"
        :duration="duration"
        :animation-direction="direction"
        :angle="110"
        class="gradient-title"
      >
        Make it memorable.
      </GradientText>
      <p>按钮直接控制 animate、duration 与 animationDirection 三个 props。</p>
    </div>
  </div>
</template>
