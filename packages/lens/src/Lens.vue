<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { LensExpose, LensPosition, LensProps, LensSlotProps } from './types'
import { useLens } from './useLens'

const props = withDefaults(defineProps<LensProps>(), {
  zoomFactor: 1.3,
  lensSize: 170,
  position: undefined,
  defaultPosition: undefined,
  isStatic: false,
  hovering: undefined,
  duration: 0.15,
  lensColor: 'black',
  showRing: true,
  disabled: false,
  keyboardStep: 16,
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<{
  'update:position': [position: LensPosition]
  'update:hovering': [hovering: boolean]
  move: [position: LensPosition]
  enter: [position: LensPosition]
  leave: []
}>()

defineSlots<{
  default?: (props: LensSlotProps) => unknown
  lens?: (props: LensSlotProps) => unknown
}>()

const rootRef = shallowRef<HTMLElement | null>(null)

const resolvedZoomFactor = computed(() =>
  Number.isFinite(props.zoomFactor) && props.zoomFactor > 0 ? props.zoomFactor : 1.3,
)

const resolvedLensSize = computed(() =>
  Number.isFinite(props.lensSize) && props.lensSize >= 0 ? props.lensSize : 170,
)

const resolvedDuration = computed(() =>
  Number.isFinite(props.duration) && props.duration >= 0 ? props.duration : 0.15,
)

const {
  isActive,
  isHovering,
  position,
  setPosition,
  show,
  hide,
  handlePointerEnter,
  handlePointerMove,
  handlePointerLeave,
  handlePointerCancel,
  handleKeydown,
  handleBlur,
} = useLens({
  containerRef: rootRef,
  position: () => props.position,
  defaultPosition: () => props.defaultPosition,
  isStatic: () => props.isStatic,
  hovering: () => props.hovering,
  disabled: () => props.disabled,
  keyboardStep: () => props.keyboardStep,
  onPositionChange: (next) => {
    emit('update:position', next)
    emit('move', next)
  },
  onHoveringChange: (next) => {
    emit('update:hovering', next)
  },
  onEnter: (pos) => {
    emit('enter', pos)
  },
  onLeave: () => {
    emit('leave')
  },
})

const slotProps = computed<LensSlotProps>(() => ({
  active: isActive.value,
  hovering: isHovering.value,
  position: position.value,
  zoomFactor: resolvedZoomFactor.value,
  lensSize: resolvedLensSize.value,
}))

const rootClasses = computed(() => [
  'w-lens',
  {
    'is-active': isActive.value,
    'is-hovering': isHovering.value,
    'is-static': props.isStatic,
    'is-disabled': props.disabled,
  },
  props.classes?.root,
])

const rootVars = computed<Record<string, string>>(() => ({
  '--w-lens-size': `${resolvedLensSize.value}px`,
  '--w-lens-zoom': String(resolvedZoomFactor.value),
  '--w-lens-duration': `${resolvedDuration.value}s`,
  '--w-lens-mask-color': props.lensColor || 'black',
}))

const positionVars = computed<Record<string, string>>(() => ({
  '--w-lens-x': `${position.value.x}px`,
  '--w-lens-y': `${position.value.y}px`,
}))

function focus() {
  rootRef.value?.focus({ preventScroll: true })
}

defineExpose<LensExpose>({
  isActive,
  isHovering,
  position,
  setPosition,
  show,
  hide,
  focus,
})
</script>

<template>
  <div
    ref="rootRef"
    :class="rootClasses"
    :style="[rootVars, styles?.root]"
    role="region"
    aria-label="图片放大镜区域"
    :tabindex="disabled || isStatic ? undefined : 0"
    @pointerenter="handlePointerEnter"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
    @pointercancel="handlePointerCancel"
    @keydown="handleKeydown"
    @blur="handleBlur"
  >
    <div class="w-lens__content" :class="classes?.content" :style="styles?.content">
      <slot v-bind="slotProps" />
    </div>

    <div
      v-if="!disabled && resolvedLensSize > 0"
      class="w-lens__layer"
      :class="classes?.lens"
      :style="[positionVars, styles?.lens]"
      aria-hidden="true"
      inert
    >
      <div class="w-lens__zoom" :class="classes?.zoom" :style="styles?.zoom">
        <slot name="lens" v-bind="slotProps">
          <slot v-bind="slotProps" />
        </slot>
      </div>
    </div>

    <div
      v-if="!disabled && showRing && resolvedLensSize > 0"
      class="w-lens__ring"
      :class="classes?.ring"
      :style="[positionVars, styles?.ring]"
      aria-hidden="true"
    />
  </div>
</template>
