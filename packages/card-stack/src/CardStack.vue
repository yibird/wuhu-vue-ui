<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type CSSProperties } from 'vue'
import type {
  CardStackEmits,
  CardStackExpose,
  CardStackItem,
  CardStackProps,
  CardStackSlots,
} from './types'

const props = withDefaults(defineProps<CardStackProps>(), {
  offset: 10,
  scaleFactor: 0.06,
  interval: 5000,
  width: 384,
  height: 240,
  autoplay: true,
  pauseOnHover: true,
  ariaLabel: '卡片堆叠',
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<CardStackEmits>()
const slots = defineSlots<CardStackSlots>()

interface StackEntry {
  key: string
  item: CardStackItem
}

const rootRef = ref<HTMLElement | null>(null)
const entries = ref<StackEntry[]>([])

let timer: ReturnType<typeof setInterval> | undefined
const hoverPaused = ref(false)
const manualPaused = ref(false)

function toCssUnit(value: number | string): string {
  return typeof value === 'number' ? `${value}px` : value
}

function buildEntries(items: CardStackItem[]): StackEntry[] {
  return items.map((item, index) => ({
    key: String(item.id ?? `${index}-${item.name}`),
    item,
  }))
}

const rootStyle = computed<CSSProperties>(() => ({
  width: toCssUnit(props.width),
  height: toCssUnit(props.height),
}))

function cardStyle(index: number): CSSProperties {
  return {
    top: `${-index * Math.max(0, props.offset)}px`,
    transform: `scale(${Math.max(0.4, 1 - index * Math.max(0, props.scaleFactor))})`,
    zIndex: entries.value.length - index,
  }
}

function isActive(index: number): boolean {
  return index === 0
}

function next() {
  if (entries.value.length < 2) return

  const last = entries.value.pop()
  if (!last) return

  entries.value.unshift(last)
  emit('change', last.item)
}

function canAutoplay(): boolean {
  return props.autoplay && entries.value.length > 1 && !manualPaused.value && !hoverPaused.value
}

function stopTimer() {
  if (timer !== undefined) {
    clearInterval(timer)
    timer = undefined
  }
}

function startTimer() {
  stopTimer()
  if (typeof window === 'undefined' || !canAutoplay()) return
  timer = setInterval(next, Math.max(500, props.interval))
}

function pause() {
  manualPaused.value = true
  stopTimer()
}

function resume() {
  manualPaused.value = false
  startTimer()
}

function handlePointerEnter() {
  if (!props.pauseOnHover) return
  hoverPaused.value = true
  stopTimer()
}

function handlePointerLeave() {
  if (!props.pauseOnHover) return
  hoverPaused.value = false
  startTimer()
}

function handleFocusIn() {
  if (!props.pauseOnHover) return
  hoverPaused.value = true
  stopTimer()
}

function handleFocusOut(event: FocusEvent) {
  if (!props.pauseOnHover) return
  const target = event.relatedTarget
  if (target instanceof Node && rootRef.value?.contains(target)) return
  hoverPaused.value = false
  startTimer()
}

watch(
  () => props.items,
  (items) => {
    entries.value = buildEntries(items)
    startTimer()
  },
  { immediate: true, deep: false },
)

watch(
  () => [props.autoplay, props.interval],
  () => {
    startTimer()
  },
)

onMounted(startTimer)

onBeforeUnmount(stopTimer)

defineExpose<CardStackExpose>({
  next,
  pause,
  resume,
})
</script>

<template>
  <div
    ref="rootRef"
    class="w-card-stack"
    :class="props.classes?.root"
    :style="[rootStyle, props.styles?.root]"
    role="group"
    :aria-label="props.ariaLabel"
    @pointerenter="handlePointerEnter"
    @pointerleave="handlePointerLeave"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <article
      v-for="(entry, index) in entries"
      :key="entry.key"
      class="w-card-stack__card"
      :class="[props.classes?.card, { 'is-active': isActive(index) }]"
      :style="[cardStyle(index), props.styles?.card]"
      :aria-hidden="isActive(index) ? undefined : 'true'"
    >
      <slot name="card" :item="entry.item" :index="index" :active="isActive(index)">
        <p v-if="entry.item.content" class="w-card-stack__content">{{ entry.item.content }}</p>
        <footer class="w-card-stack__author">
          <strong class="w-card-stack__name">{{ entry.item.name }}</strong>
          <span v-if="entry.item.designation" class="w-card-stack__designation">
            {{ entry.item.designation }}
          </span>
        </footer>
      </slot>
    </article>
  </div>
</template>
