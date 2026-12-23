<script setup lang="ts">
import { computed, ref } from 'vue'
import type { MarqueeProps } from './types'
import { useMarquee } from './useMarquee'

const props = withDefaults(defineProps<MarqueeProps>(), {
  direction: 'left',
  duration: 40,
  gap: 16,
  repeat: 4,
  pauseOnHover: false,
})

defineSlots<{
  default?: () => unknown
}>()

const rootRef = ref<HTMLElement | null>(null)
const isVertical = computed(() => props.direction === 'up' || props.direction === 'down')
const isReverse = computed(() => props.direction === 'right' || props.direction === 'down')

const { copies } = useMarquee(rootRef, {
  repeat: () => props.repeat,
  vertical: () => isVertical.value,
  gap: () => props.gap,
})

const rootClasses = computed(() => ({
  'w-marquee--vertical': isVertical.value,
  'is-reverse': isReverse.value,
  'is-pause-on-hover': props.pauseOnHover,
}))

function toCssTime(value: number | string): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `${Math.max(0, value)}s` : '40s'
  }
  const trimmed = value.trim()
  if (/^-?\d*\.?\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isFinite(numeric) ? `${Math.max(0, numeric)}s` : '40s'
  }
  return trimmed || '40s'
}

function toCssLength(value: number | string): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `${Math.max(0, value)}px` : '0px'
  }
  const trimmed = value.trim()
  if (/^-?\d*\.?\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isFinite(numeric) ? `${Math.max(0, numeric)}px` : '0px'
  }
  return trimmed || '0px'
}

const rootStyle = computed<Record<string, string>>(() => ({
  '--w-marquee-duration': toCssTime(props.duration),
  '--w-marquee-gap': toCssLength(props.gap),
  '--w-marquee-copies': String(copies.value),
}))
</script>

<template>
  <div ref="rootRef" class="w-marquee" :class="rootClasses" :style="rootStyle">
    <div class="w-marquee__track">
      <div
        v-for="index in copies"
        :key="index"
        class="w-marquee__copy"
        :aria-hidden="index > 1 ? 'true' : undefined"
        :inert="index > 1 || undefined"
      >
        <slot />
      </div>
    </div>
  </div>
</template>
