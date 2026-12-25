<script setup lang="ts">
import { computed } from 'vue'

type IconSpec = readonly [path: string, strokeWidth: number, linecap?: 'round', linejoin?: 'round']

const ICONS = {
  'chevron-down': ['m4.5 6.5 3.5 3 3.5-3', 1.5, 'round', 'round'],
  close: ['M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5', 1.5, 'round'],
  calendar: [
    'M4.25 3.25h7.5a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-7.5a2 2 0 0 1-2-2v-6.5a2 2 0 0 1 2-2ZM5.25 1.75v2.5M10.75 1.75v2.5M2.25 6.5h11.5',
    1.3,
    'round',
  ],
  user: [
    'M10.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM3.25 13.25c.6-2.2 2.4-3.5 4.75-3.5s4.15 1.3 4.75 3.5',
    1.3,
    'round',
  ],
  folder: [
    'M2.25 4.5A1.5 1.5 0 0 1 3.75 3h2.6l1.3 1.5h4.6a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5h-8.5a1.5 1.5 0 0 1-1.5-1.5v-7Z',
    1.3,
    undefined,
    'round',
  ],
  subtasks: ['M3 4.25h10M3 8h10M3 11.75h6.5', 1.3, 'round'],
  link: [
    'M6.5 9.5 9.5 6.5M5.25 6.75l-1.5 1.5a2.12 2.12 0 1 0 3 3l1.5-1.5M7.75 4.25l1.5-1.5a2.12 2.12 0 0 1 3 3l-1.5 1.5',
    1.3,
    'round',
  ],
} satisfies Record<string, IconSpec>

const props = defineProps<{
  name: keyof typeof ICONS
}>()

const icon = computed<IconSpec>(() => ICONS[props.name])
</script>

<template>
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      :d="icon[0]"
      stroke="currentColor"
      :stroke-width="icon[1]"
      :stroke-linecap="icon[2]"
      :stroke-linejoin="icon[3]"
    />
  </svg>
</template>
