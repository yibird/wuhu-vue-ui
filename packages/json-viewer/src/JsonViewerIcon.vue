<script setup lang="ts">
import { computed } from 'vue'

type IconSpec = readonly [
  viewBox: string,
  path: string,
  strokeWidth: number,
  linecap?: 'round',
  linejoin?: 'round',
]

const ICONS = {
  search: [
    '0 0 16 16',
    'M11.75 7a4.75 4.75 0 1 1-9.5 0 4.75 4.75 0 0 1 9.5 0ZM10.75 10.75 13.75 13.75',
    1.4,
    'round',
  ],
  'chevron-up': ['0 0 16 16', 'm4 10 4-4 4 4', 1.5, 'round', 'round'],
  'chevron-down': ['0 0 16 16', 'm4 6 4 4 4-4', 1.5, 'round', 'round'],
  close: ['0 0 16 16', 'm4.5 4.5 7 7m0-7-7 7', 1.5, 'round'],
  'expand-all': [
    '0 0 16 16',
    'm4.5 6 3.5-3.2L11.5 6M4.5 10l3.5 3.2L11.5 10',
    1.4,
    'round',
    'round',
  ],
  'collapse-all': [
    '0 0 16 16',
    'm4.5 3.2 3.5 3.2 3.5-3.2M4.5 12.8 8 9.6l3.5 3.2',
    1.4,
    'round',
    'round',
  ],
  sun: [
    '0 0 16 16',
    'M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.58 3.58l1.06 1.06M11.36 11.36l1.06 1.06M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06',
    1.4,
    'round',
  ],
  moon: [
    '0 0 16 16',
    'M13.2 9.9A5.4 5.4 0 0 1 6.1 2.8a5.5 5.5 0 1 0 7.1 7.1Z',
    1.4,
    undefined,
    'round',
  ],
  check: ['0 0 16 16', 'm3.5 8.5 3 3 6-6.5', 1.7, 'round', 'round'],
  copy: [
    '0 0 16 16',
    'M7 5.5h4.5A1.5 1.5 0 0 1 13 7v5a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 12V7A1.5 1.5 0 0 1 7 5.5ZM10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4.5A1.5 1.5 0 0 0 3 4v6.5A1.5 1.5 0 0 0 4.5 12h1',
    1.35,
  ],
  caret: ['0 0 12 12', 'm4.25 2.75 3.5 3.25-3.5 3.25', 1.5, 'round', 'round'],
  'external-link': [
    '0 0 14 14',
    'M5.5 3H3.5A1.5 1.5 0 0 0 2 4.5v6A1.5 1.5 0 0 0 3.5 12h6A1.5 1.5 0 0 0 11 10.5v-2M8 2h4v4M12 2 6.5 7.5',
    1.3,
    'round',
    'round',
  ],
  'check-sm': ['0 0 14 14', 'm3 7.5 2.5 2.5 5.5-5.8', 1.6, 'round', 'round'],
  'copy-sm': [
    '0 0 14 14',
    'M6.1 4.8h4.1a1.3 1.3 0 0 1 1.3 1.3v4.4a1.3 1.3 0 0 1-1.3 1.3H6.1a1.3 1.3 0 0 1-1.3-1.3V6.1a1.3 1.3 0 0 1 1.3-1.3ZM9.2 4.8V3.5A1.3 1.3 0 0 0 7.9 2.2H3.8A1.3 1.3 0 0 0 2.5 3.5v5.6a1.3 1.3 0 0 0 1.3 1.3h1',
    1.25,
  ],
  hash: [
    '0 0 14 14',
    'M4.5 2.5h1.2l-2 9H2.5l2-9Zm4.8 0h1.2l-2 9H7.3l2-9ZM2 5.4h9.5M1.5 8.6h9.5',
    1.15,
    'round',
  ],
} satisfies Record<string, IconSpec>

const props = defineProps<{
  name: keyof typeof ICONS
}>()

const icon = computed<IconSpec>(() => ICONS[props.name])
</script>

<template>
  <svg :viewBox="icon[0]" fill="none" aria-hidden="true">
    <path
      :d="icon[1]"
      stroke="currentColor"
      :stroke-width="icon[2]"
      :stroke-linecap="icon[3]"
      :stroke-linejoin="icon[4]"
    />
  </svg>
</template>
