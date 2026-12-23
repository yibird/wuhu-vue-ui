<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, watch, type CSSProperties } from 'vue'
import { lockBodyScroll, unlockBodyScroll } from './hooks/scrollLock'
import type { LoadingAnimation, LoadingProps, LoadingSlots } from './types'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<LoadingProps>(), {
  animation: 'ring',
  full: false,
  open: true,
  size: 40,
  color: undefined,
  gradient: false,
  title: undefined,
  description: undefined,
  mask: true,
  zIndex: 2000,
  teleportTo: 'body',
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  'after-leave': []
}>()

defineSlots<LoadingSlots>()

const attrs = useAttrs()

const VALID_ANIMATIONS = new Set<LoadingAnimation>(['bars', 'beat', 'pulse', 'ring', 'spinner'])

const resolvedAnimation = computed<LoadingAnimation>(() =>
  VALID_ANIMATIONS.has(props.animation) ? props.animation : 'ring',
)

const gradientValue = computed<string | undefined>(() => {
  const value = props.gradient

  if (!value) return undefined

  if (value === true) {
    // A soft radial highlight in the top-left corner plus a subtle 158deg
    // linear wash. Relative gradient sizes keep it responsive, and mixing the
    // primary color into the theme surface keeps it subtle in both themes.
    return [
      'radial-gradient(120% 90% at 0% 0%,',
      'color-mix(in srgb, var(--w-loading-color-primary) 8%, transparent),',
      'transparent 72%),',
      'linear-gradient(158deg,',
      'var(--w-loading-color-surface) 0%,',
      'var(--w-loading-color-surface) 48%,',
      'color-mix(in srgb, var(--w-loading-color-primary) 7%, var(--w-loading-color-surface)) 100%)',
    ].join(' ')
  }

  if (typeof value === 'string') return value

  const colors = value.filter(Boolean)
  if (colors.length === 0) return undefined
  // A single stop is duplicated so the value stays a real gradient instead
  // of silently degrading into a solid background color.
  if (colors.length === 1) return `linear-gradient(135deg, ${colors[0]}, ${colors[0]})`
  return `linear-gradient(135deg, ${colors.join(', ')})`
})

const strokeColor = computed(() => props.color ?? 'var(--w-loading-color-primary)')

const rootStyle = computed<CSSProperties>(() => ({
  zIndex: props.full ? props.zIndex : undefined,
  '--w-loading-primary': strokeColor.value,
  '--w-loading-size': toCssUnit(props.size),
  ...(gradientValue.value ? { '--w-loading-gradient': gradientValue.value } : {}),
}))

const restAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
})

const teleportTarget = computed(() =>
  props.teleportTo === false ? 'body' : (props.teleportTo ?? 'body'),
)
const teleportDisabled = computed(() => !props.full || props.teleportTo === false)

function toCssUnit(value: string | number | undefined): string | undefined {
  if (value === undefined || value === '') return undefined
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? `${value}px` : undefined
  }
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (/^\d*\.?\d+$/.test(trimmed)) {
    return Number(trimmed) > 0 ? `${trimmed}px` : undefined
  }
  return trimmed
}

let scrollLocked = false

function syncScrollLock() {
  const shouldLock = props.full && props.open

  if (shouldLock && !scrollLocked) {
    lockBodyScroll()
    scrollLocked = true
  } else if (!shouldLock && scrollLocked) {
    unlockBodyScroll()
    scrollLocked = false
  }
}

watch(() => [props.full, props.open], syncScrollLock)

onMounted(syncScrollLock)

onBeforeUnmount(() => {
  if (!scrollLocked) return
  unlockBodyScroll()
  scrollLocked = false
})

function close() {
  emit('update:open', false)
}

defineExpose({
  close,
})
</script>

<template>
  <Teleport :to="teleportTarget" :disabled="teleportDisabled">
    <Transition name="w-loading-fade" @after-leave="emit('after-leave')">
      <div
        v-if="open"
        v-bind="restAttrs"
        class="w-loading"
        :class="[
          attrs.class,
          props.classes?.root,
          {
            'w-loading--full': full,
            'w-loading--masked': full && mask,
            [`w-loading--${resolvedAnimation}`]: true,
          },
        ]"
        :style="[rootStyle, attrs.style, props.styles?.root]"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div
          class="w-loading__content"
          :class="props.classes?.content"
          :style="props.styles?.content"
        >
          <div
            class="w-loading__indicator"
            :class="props.classes?.indicator"
            :style="props.styles?.indicator"
          >
            <slot>
              <div v-if="resolvedAnimation === 'bars'" class="w-loading__bars">
                <span /><span /><span /><span /><span />
              </div>
              <div v-else-if="resolvedAnimation === 'beat'" class="w-loading__beat" />
              <div v-else-if="resolvedAnimation === 'pulse'" class="w-loading__pulse">
                <span /><span /><span />
              </div>
              <div v-else-if="resolvedAnimation === 'spinner'" class="w-loading__spinner">
                <span /><span />
              </div>
              <div v-else class="w-loading__ring">
                <svg class="w-loading__ring-svg" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                  <circle class="w-loading__ring-track" cx="20" cy="20" r="18.5" stroke-width="3" />
                  <circle
                    class="w-loading__ring-arc"
                    cx="20"
                    cy="20"
                    r="18.5"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-dasharray="39 78"
                  />
                </svg>
                <span />
              </div>
            </slot>
          </div>

          <div
            v-if="title || $slots.title"
            class="w-loading__title"
            :class="props.classes?.title"
            :style="props.styles?.title"
          >
            <slot name="title">{{ title }}</slot>
          </div>
          <div
            v-if="description || $slots.description"
            class="w-loading__description"
            :class="props.classes?.description"
            :style="props.styles?.description"
          >
            <slot name="description">{{ description }}</slot>
          </div>

          <span
            v-if="!title && !$slots.title && !description && !$slots.description"
            class="w-loading__sr-only"
          >
            加载中
          </span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
