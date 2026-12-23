<script setup lang="ts">
import { computed } from 'vue'
import { DEFAULT_GRADIENT_COLORS } from './constants'
import type { GradientTextProps, GradientTextSlotProps } from './types'

const props = withDefaults(defineProps<GradientTextProps>(), {
  colors: () => [...DEFAULT_GRADIENT_COLORS],
  gradient: '',
  type: 'linear',
  angle: 90,
  animate: false,
  duration: 6000,
  animationDirection: 'alternate',
})

defineSlots<{
  default?: (props: GradientTextSlotProps) => unknown
}>()

const isConicAnimated = computed(() => props.animate && props.type === 'conic' && !props.gradient)

const backgroundImage = computed(() => {
  if (props.gradient) return props.gradient

  const colors = props.colors.length > 0 ? props.colors : DEFAULT_GRADIENT_COLORS
  // A single stop is invalid CSS and would leave transparent text. Repeating
  // the color produces a solid fill for every gradient type.
  const single = colors[0]
  const stops =
    colors.length === 1 && single !== undefined ? `${single}, ${single}` : colors.join(', ')

  if (props.type === 'radial') {
    return `radial-gradient(circle at 50% 50%, ${stops})`
  }
  const angle = Number.isFinite(props.angle) ? props.angle : 90
  if (props.type === 'conic') {
    const startAngle = props.animate ? `var(--w-gradient-angle, ${angle}deg)` : `${angle}deg`
    return `conic-gradient(from ${startAngle} at 50% 50%, ${stops})`
  }
  return `linear-gradient(${angle}deg, ${stops})`
})

const style = computed(() => {
  const result: Record<string, string> = {
    backgroundImage: backgroundImage.value,
    backgroundSize: props.animate && !isConicAnimated.value ? '200% 200%' : 'auto',
  }

  if (props.animate) {
    const duration = Number.isFinite(props.duration) ? Math.max(0, props.duration) : 6000
    result.animationDuration = `${duration}ms`
    result.animationDirection = props.animationDirection
    if (isConicAnimated.value) {
      const angle = Number.isFinite(props.angle) ? props.angle : 90
      result['--w-gradient-angle'] = `${angle}deg`
    }
  }

  return result
})

const slotProps = computed<GradientTextSlotProps>(() => ({
  gradient: backgroundImage.value,
}))
</script>

<template>
  <span
    class="w-gradient-text"
    :class="{ 'is-animated': animate, 'is-conic': isConicAnimated }"
    :style="style"
  >
    <slot v-bind="slotProps" />
  </span>
</template>
