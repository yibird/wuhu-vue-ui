<script setup lang="ts">
defineProps<{
  loading: boolean
  copied: boolean
}>()
</script>

<template>
  <span class="w-copy__icon" aria-hidden="true">
    <Transition name="w-copy-icon" mode="out-in">
      <svg v-if="loading" key="loading" viewBox="0 0 24 24" fill="none" class="w-copy__spinner">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2" opacity="0.22" />
        <path
          d="M20.5 12a8.5 8.5 0 0 0-8.5-8.5"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>

      <svg
        v-else-if="copied"
        key="copied"
        viewBox="0 0 24 24"
        fill="none"
        class="w-copy__check-svg"
      >
        <path
          class="w-copy__check"
          d="m5 12.5 4.2 4.2L19 6.9"
          pathLength="1"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>

      <svg v-else key="copy" viewBox="0 0 24 24" fill="none">
        <rect
          x="9"
          y="9"
          width="10.5"
          height="11"
          rx="2.2"
          stroke="currentColor"
          stroke-width="1.75"
        />
        <path
          d="M15 9V6.2A2.2 2.2 0 0 0 12.8 4H6.2A2.2 2.2 0 0 0 4 6.2v7.6A2.2 2.2 0 0 0 6.2 16H9"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"
        />
      </svg>
    </Transition>
  </span>
</template>
