<script setup lang="ts">
import { toRaw, type StyleValue, type VNodeChild } from 'vue'
import type { CommandMenuClassValue, CommandMenuItem, CommandMenuItemSlotProps } from './types'

const props = defineProps<{
  id?: string
  item: CommandMenuItem
  index: number
  active: boolean
  hovered: boolean
  selected: boolean
  disabled: boolean
  itemClass?: CommandMenuClassValue
  itemStyle?: StyleValue
}>()

const emit = defineEmits<{
  hover: [item: CommandMenuItem]
  select: [item: CommandMenuItem]
}>()

defineSlots<{
  default?: (props: CommandMenuItemSlotProps) => VNodeChild
}>()

function triggerSelect() {
  emit('select', props.item)
}
</script>

<template>
  <div
    :id="id"
    class="w-command-menu__item"
    :class="[
      {
        'is-active': active,
        'is-hovered': hovered,
        'is-selected': selected,
        'is-disabled': disabled,
      },
      itemClass,
    ]"
    :style="itemStyle"
    role="option"
    :aria-selected="selected"
    :aria-disabled="disabled || undefined"
    @mouseenter="emit('hover', item)"
    @mousedown.prevent
    @click="triggerSelect"
  >
    <slot
      :item="item"
      :index="index"
      :active="active"
      :selected="selected"
      :disabled="disabled"
      :select="triggerSelect"
    >
      <span v-if="item.icon" class="w-command-menu__item-icon" aria-hidden="true">
        <span v-if="typeof item.icon === 'string'">{{ item.icon }}</span>
        <component :is="toRaw(item.icon)" v-else focusable="false" />
      </span>

      <span class="w-command-menu__item-content">
        <span class="w-command-menu__item-label">{{ item.label }}</span>
        <span v-if="item.description" class="w-command-menu__item-description">
          {{ item.description }}
        </span>
      </span>

      <kbd v-if="item.shortcut" class="w-command-menu__shortcut">{{ item.shortcut }}</kbd>
    </slot>
  </div>
</template>
