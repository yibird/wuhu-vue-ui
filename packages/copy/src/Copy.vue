<script setup lang="ts">
import { computed } from 'vue'
import CopyIcon from './CopyIcon.vue'
import type { CopyProps, CopySlotProps } from './types'
import { useCopyAction } from './useCopyAction'

const props = withDefaults(defineProps<CopyProps>(), {
  disabled: false,
  duration: 1800,
  showIcon: true,
})

const emit = defineEmits<{
  copy: [isSupported: boolean]
  success: [text: string]
  error: [error: Error]
}>()

defineSlots<{
  default?: (props: CopySlotProps) => unknown
  prefix?: () => unknown
  suffix?: () => unknown
}>()

const { copied, loading, error, isSupported, execute, reset } = useCopyAction({
  getText: () => props.text,
  // Clicking the success icon must not restart the copy or its animation.
  isBlocked: () => props.disabled || (props.showIcon && copied.value),
  duration: () => props.duration,
  onCopy: (supported) => emit('copy', supported),
  onSuccess: (text) => emit('success', text),
  onError: (cause) => emit('error', cause),
})

const isDisabled = computed(() => props.disabled || loading.value)
const isInert = computed(() => isDisabled.value || (props.showIcon && copied.value))

const triggerLabel = computed(() => {
  if (copied.value) return '复制成功'
  return loading.value ? '复制中' : '复制'
})

const statusMessage = computed(() => {
  if (copied.value) return '复制成功'
  if (error.value) return '复制失败'
  return ''
})

const rootClasses = computed(() => ({
  'is-copied': copied.value,
  'is-loading': loading.value,
  'is-disabled': isDisabled.value,
  'has-icon': props.showIcon,
}))

const slotProps = computed<CopySlotProps>(() => ({
  copied: copied.value,
  loading: loading.value,
  error: error.value,
  isSupported: isSupported.value,
  copy: execute,
}))

function handleTriggerKeydown(event: KeyboardEvent): void {
  if (event.target !== event.currentTarget) return
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  void execute()
}

defineExpose({
  copied,
  loading,
  error,
  isSupported,
  copy: execute,
  reset,
})
</script>

<template>
  <span class="w-copy" :class="rootClasses">
    <slot name="prefix" />

    <button
      v-if="showIcon"
      type="button"
      class="w-copy__trigger w-copy__trigger--icon"
      :aria-label="triggerLabel"
      :aria-disabled="copied || undefined"
      :disabled="isDisabled"
      @click="execute"
    >
      <CopyIcon :loading="loading" :copied="copied" />
    </button>

    <!--
      Non-icon mode accepts arbitrary slot content, so it renders a focusable
      container instead of nesting everything inside a <button>.
    -->
    <span
      v-else
      class="w-copy__trigger"
      role="button"
      :tabindex="isInert ? -1 : 0"
      :aria-disabled="isInert || undefined"
      @click="execute"
      @keydown="handleTriggerKeydown"
    >
      <slot v-bind="slotProps" />
    </span>

    <template v-if="showIcon">
      <slot name="suffix">
        <slot v-bind="slotProps" />
      </slot>
    </template>
    <slot v-else name="suffix" />

    <span class="w-copy__sr-only" role="status" aria-live="polite">{{ statusMessage }}</span>
  </span>
</template>
