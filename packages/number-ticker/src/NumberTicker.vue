<script setup lang="ts">
import { usePrefersReducedMotion, useRaf } from '@wuhu-vue-ui/core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { NumberTickerCharacter, NumberTickerProps } from './types'

const props = withDefaults(defineProps<NumberTickerProps>(), {
  startValue: 0,
  duration: 800,
  decimals: 0,
  locale: 'zh-CN',
  useGrouping: true,
  prefix: '',
  suffix: '',
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  animateOnMount: true,
})

const reducedMotion = usePrefersReducedMotion()
const displayValue = ref(
  props.animateOnMount && !reducedMotion.value ? props.startValue : props.value,
)
/**
 * Two frames: the first paints `startValue`, the second switches to the target
 * value so the CSS wheel transition has a real starting position to animate from.
 */
const MOUNT_ANIMATION_FRAMES = 2
let mountedFrames = 0

const mountRaf = useRaf(() => {
  if (unmounted) return
  mountedFrames += 1
  if (mountedFrames >= MOUNT_ANIMATION_FRAMES) {
    displayValue.value = props.value
    return
  }
  mountRaf.schedule()
})

const normalizedDecimals = computed(() => {
  const value = Number.isFinite(props.decimals) ? Math.trunc(props.decimals) : 0
  return Math.min(20, Math.max(0, value))
})

const numberFormatter = computed<Intl.NumberFormat | null>(() => {
  try {
    return new Intl.NumberFormat(props.locale, {
      minimumFractionDigits: normalizedDecimals.value,
      maximumFractionDigits: normalizedDecimals.value,
      useGrouping: props.useGrouping,
    })
  } catch {
    return null
  }
})

const digitGlyphs = computed(() => {
  const fallback = Array.from({ length: 10 }, (_, index) => String(index))

  try {
    const formatter = new Intl.NumberFormat(props.locale, {
      useGrouping: false,
      maximumFractionDigits: 0,
    })
    return Array.from({ length: 10 }, (_, index) => formatter.format(index))
  } catch {
    return fallback
  }
})

const digitLookup = computed(() => {
  const lookup = new Map<string, number>()
  digitGlyphs.value.forEach((glyph, index) => {
    if (Array.from(glyph).length === 1) lookup.set(glyph, index)
  })
  return lookup
})

function formatNumber(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0
  if (numberFormatter.value) return numberFormatter.value.format(safeValue)
  return safeValue.toFixed(normalizedDecimals.value)
}

const characters = computed<NumberTickerCharacter[]>(() =>
  Array.from(formatNumber(displayValue.value)).map((char) => ({
    char,
    digit: digitLookup.value.get(char) ?? null,
  })),
)

const accessibleLabel = computed(() => `${props.prefix}${formatNumber(props.value)}${props.suffix}`)

const style = computed(() => {
  const duration = Number.isFinite(props.duration) ? Math.max(0, props.duration) : 800
  return {
    '--w-number-ticker-duration': `${duration}ms`,
    '--w-number-ticker-easing': props.easing,
  }
})

function collectDigitKeys(list: NumberTickerCharacter[]): number[] {
  const keys: number[] = []
  for (let index = 0; index < list.length; index += 1) {
    if (list[index]?.digit !== null) {
      keys.push(list.length - index)
    }
  }
  return keys
}

const settledKeys = shallowRef<Set<number>>(new Set(collectDigitKeys(characters.value)))

let settleFrames = 0

const settleRaf = useRaf(() => {
  if (unmounted) return
  settleFrames += 1
  if (settleFrames >= MOUNT_ANIMATION_FRAMES) {
    settledKeys.value = new Set(collectDigitKeys(characters.value))
    return
  }
  settleRaf.schedule()
})

function digitTransform(digit: number, rightKey: number): string {
  const effectiveDigit = settledKeys.value.has(rightKey) ? digit : 0
  return `translate3d(0, -${effectiveDigit * 10}%, 0)`
}

watch(characters, (nextCharacters) => {
  const keys = collectDigitKeys(nextCharacters)
  if (reducedMotion.value) {
    settleRaf.cancel()
    settledKeys.value = new Set(keys)
    return
  }
  const current = settledKeys.value
  const retained = new Set<number>()
  let hasNewDigit = false
  for (const key of keys) {
    if (current.has(key)) {
      retained.add(key)
    } else {
      hasNewDigit = true
    }
  }

  if (retained.size !== current.size) {
    settledKeys.value = retained
  }

  if (hasNewDigit) {
    settleFrames = 0
    settleRaf.schedule()
  }
})

watch(reducedMotion, (reduced) => {
  if (!reduced) return
  mountRaf.cancel()
  settleRaf.cancel()
  displayValue.value = props.value
  settledKeys.value = new Set(collectDigitKeys(characters.value))
})

watch(
  () => props.value,
  (value) => {
    mountRaf.cancel()
    displayValue.value = value
  },
)

watch(
  () => [props.locale, props.decimals, props.useGrouping],
  () => {
    mountRaf.cancel()
    displayValue.value = props.value
  },
)

let unmounted = false

onMounted(() => {
  if (!props.animateOnMount || reducedMotion.value || displayValue.value === props.value) return

  nextTick(() => {
    if (unmounted) return
    mountedFrames = 0
    mountRaf.schedule()
  })
})

onBeforeUnmount(() => {
  unmounted = true
  mountRaf.cancel()
  settleRaf.cancel()
})

defineExpose({
  formatted: accessibleLabel,
})
</script>

<template>
  <span class="w-number-ticker" role="img" :aria-label="accessibleLabel" :style="style">
    <span class="w-number-ticker__visual" aria-hidden="true">
      <span v-if="prefix" class="w-number-ticker__affix">{{ prefix }}</span>
      <!--
        Key from the right so adding/removing a leading digit (e.g. 99 -> 100)
        keeps existing digit wheels mounted and the right-aligned roll stable.
      -->
      <template v-for="(character, index) in characters" :key="characters.length - index">
        <span v-if="character.digit !== null" class="w-number-ticker__digit">
          <span
            class="w-number-ticker__strip"
            :style="{ transform: digitTransform(character.digit, characters.length - index) }"
          >
            <span v-for="(digit, digitIndex) in digitGlyphs" :key="digitIndex">{{ digit }}</span>
          </span>
        </span>
        <span v-else class="w-number-ticker__char">{{ character.char }}</span>
      </template>
      <span v-if="suffix" class="w-number-ticker__affix">{{ suffix }}</span>
    </span>
  </span>
</template>
