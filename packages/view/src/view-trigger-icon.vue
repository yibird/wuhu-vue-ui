<template>
  <!-- Root scales on hover; the inner span flips in 3D. Keeping the two
       transforms on separate elements avoids sub-pixel jitter. -->
  <span
    class="w-view-trigger-icon"
    :class="[`w-view-trigger-icon--${props.direction}`, { 'is-collapsed': props.collapsed }]"
    aria-hidden="true"
  >
    <span class="w-view-trigger-icon__flip">
      <svg
        class="w-view-trigger-icon__svg"
        v-bind="icon.attrs"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path :d="icon.d" />
      </svg>
    </span>
  </span>
</template>

<script lang="ts">
// Long, thin chevrons matching the 48×26 / 26×48 trigger buttons; even pixel
// sizes keep the stroke on whole pixels once centered. Module scope: shared by
// every instance.
const ICONS = {
  vertical: { attrs: { viewBox: '0 0 24 12', width: 20, height: 10 }, d: 'M3 8.5 12 3.5 21 8.5' },
  horizontal: { attrs: { viewBox: '0 0 12 24', width: 10, height: 20 }, d: 'M8.5 3 3.5 12 8.5 21' },
} as const
</script>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  direction: 'vertical' | 'horizontal'
  collapsed?: boolean
}>()

const icon = computed(() => ICONS[props.direction])
</script>
