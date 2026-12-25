<script setup lang="ts">
import { computed, ref } from 'vue'
import type { MarqueeProps } from './types'
import { useMarquee } from './useMarquee'

const props = withDefaults(defineProps<MarqueeProps>(), {
  direction: 'left',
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
  gap: () => props.gap ?? 16,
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
  if (!trimmed) return '40s'
  if (/^-?\d*\.?\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isFinite(numeric) ? `${Math.max(0, numeric)}s` : '40s'
  }
  if (/^-\d*\.?\d+[a-z]+$/i.test(trimmed)) {
    return '0s'
  }
  return trimmed
}

function toCssLength(value: number | string): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `${Math.max(0, value)}px` : '0px'
  }
  const trimmed = value.trim()
  if (!trimmed) return '0px'
  if (/^-?\d*\.?\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isFinite(numeric) ? `${Math.max(0, numeric)}px` : '0px'
  }
  if (trimmed.includes('%') || /^-\d*\.?\d+[a-z]+$/i.test(trimmed)) {
    return '0px'
  }
  return trimmed
}

const rootStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    '--w-marquee-copies': String(copies.value),
  }
  if (props.duration !== undefined) {
    style['--w-marquee-duration'] = toCssTime(props.duration)
  }
  if (props.gap !== undefined) {
    style['--w-marquee-gap'] = toCssLength(props.gap)
  }
  return style
})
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
