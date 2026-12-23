<script setup lang="ts">
import { shallowRef } from 'vue'
import { vTooltip } from '@wuhu-vue-ui/tooltip'
import type { CommandMenuClasses, CommandMenuStyles } from './types'

defineProps<{
  query: string
  placeholder: string
  disabled: boolean
  expanded: boolean
  listboxId: string
  activeOptionId?: string
  classes?: CommandMenuClasses
  styles?: CommandMenuStyles
}>()

const emit = defineEmits<{
  'update:query': [value: string]
  clear: []
  compositionstart: []
  compositionend: [value: string]
}>()

const inputRef = shallowRef<HTMLInputElement>()

function focus() {
  inputRef.value?.focus({ preventScroll: true })
}

function handleInput(event: Event) {
  emit('update:query', (event.target as HTMLInputElement).value)
}

function handleCompositionEnd(event: CompositionEvent) {
  emit('compositionend', (event.target as HTMLInputElement).value)
}

defineExpose({
  focus,
  inputRef,
})
</script>

<template>
  <div class="w-command-menu__search" :class="classes?.search" :style="styles?.search">
    <svg
      class="w-command-menu__search-icon"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="8.75" cy="8.75" r="5.25" />
      <path d="m12.75 12.75 3.75 3.75" />
    </svg>

    <input
      ref="inputRef"
      class="w-command-menu__input"
      :class="classes?.input"
      :style="styles?.input"
      type="text"
      role="combobox"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      :value="query"
      :placeholder="placeholder"
      :disabled="disabled"
      aria-label="搜索命令"
      aria-autocomplete="list"
      :aria-expanded="expanded"
      :aria-controls="listboxId"
      :aria-activedescendant="activeOptionId"
      :aria-disabled="disabled || undefined"
      @input="handleInput"
      @compositionstart="emit('compositionstart')"
      @compositionend="handleCompositionEnd"
    />

    <Transition name="w-command-menu-clear">
      <button
        v-if="query && !disabled"
        type="button"
        class="w-command-menu__clear"
        :class="classes?.clear"
        :style="styles?.clear"
        :disabled="disabled"
        aria-label="清除搜索"
        v-tooltip="'清除搜索'"
        @mousedown.prevent
        @click="emit('clear')"
      >
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="m4.25 4.25 7.5 7.5M11.75 4.25l-7.5 7.5"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </Transition>
  </div>
</template>
