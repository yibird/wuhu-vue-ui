<script setup lang="ts">
import type { DependencyLine } from '../utils/layout'

defineProps<{
  lines: DependencyLine[]
  markerId: string
  width: number
  height: number
  left: number
}>()
</script>

<template>
  <svg
    class="w-gantt__dependencies"
    :width="width"
    :height="height"
    :style="{ left: `${left}px` }"
    aria-hidden="true"
  >
    <defs>
      <marker
        :id="markerId"
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="6"
        markerHeight="6"
        orient="auto"
      >
        <path d="M 0 0 L 8 4 L 0 8 z" class="w-gantt__arrow-head" />
      </marker>
    </defs>
    <path
      v-for="line in lines"
      :key="line.key"
      :d="line.path"
      class="w-gantt__dependency-path"
      :marker-end="`url(#${markerId})`"
    />
  </svg>
</template>
