<script setup lang="ts">
import { ref } from 'vue'
import type { RippleOptions, RippleProps } from './types'
import { useRipple } from './useRipple'

const props = withDefaults(defineProps<RippleProps>(), {
  color: 'currentColor',
  duration: 600,
  disabled: false,
  center: false,
  trigger: 'pointerdown',
  tag: 'span',
})

defineSlots<{
  default?: () => unknown
}>()

const root = ref<HTMLElement | null>(null)
const { createRipple } = useRipple()

function rippleOptions(): RippleOptions {
  return {
    color: props.color,
    duration: props.duration,
    disabled: props.disabled,
    center: props.center,
    trigger: props.trigger,
  }
}

function handlePointerDown(event: PointerEvent) {
  if (props.trigger !== 'pointerdown' || !root.value) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  createRipple(root.value, event, rippleOptions())
}

function handleClick(event: MouseEvent) {
  if (!root.value) return

  const keyboard = event.detail === 0
  if (props.trigger === 'click' || keyboard) {
    createRipple(root.value, event, rippleOptions())
  }
}
</script>

<template>
  <component
    :is="tag"
    ref="root"
    class="w-ripple"
    @pointerdown="handlePointerDown"
    @click="handleClick"
  >
    <slot />
  </component>
</template>
