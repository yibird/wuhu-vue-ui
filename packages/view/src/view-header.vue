<template>
  <header
    class="w-view-header"
    :class="[{ 'w-view-header-collapsed': collapsed }, props.classes?.root]"
    :style="[headerStyle, props.styles?.root]"
  >
    <div
      :id="contentId"
      class="w-view-header__body"
      :class="props.classes?.body"
      :style="props.styles?.body"
      :aria-hidden="collapsed"
      :inert="collapsed"
    >
      <div
        class="w-view-header__content"
        :class="props.classes?.content"
        :style="props.styles?.content"
      >
        <slot :collapsed="collapsed" />
      </div>
    </div>

    <div
      v-if="showTrigger"
      class="w-view-header__trigger"
      :class="props.classes?.trigger"
      :style="props.styles?.trigger"
    >
      <slot v-if="slots.trigger" name="trigger" :collapsed="collapsed" :toggle="toggle" />
      <button
        v-else
        type="button"
        class="w-view-header__trigger-button"
        :class="props.classes?.triggerButton"
        :style="props.styles?.triggerButton"
        :aria-label="collapsed ? expandLabel : collapseLabel"
        :aria-controls="contentId"
        :aria-expanded="!collapsed"
        @click="toggle"
      >
        <ViewTriggerIcon
          direction="vertical"
          :collapsed="collapsed"
          class="w-view-header__trigger-icon"
          :class="props.classes?.triggerIcon"
          :style="props.styles?.triggerIcon"
        />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, inject, useId, type CSSProperties } from 'vue'
import { negateCssSize, viewContextKey } from './context'
import type { ViewCollapseEmits, ViewHeaderProps, ViewHeaderSlots } from './types'
import { useCollapse } from './useCollapse'
import ViewTriggerIcon from './view-trigger-icon.vue'

const props = withDefaults(defineProps<ViewHeaderProps>(), {
  collapsible: false,
  trigger: true,
})

const collapseLabel = '收起头部'
const expandLabel = '展开头部'

const collapsed = defineModel<boolean>('collapsed', { default: false })
const emits = defineEmits<ViewCollapseEmits>()
const slots = defineSlots<ViewHeaderSlots>()

const contentId = useId()
const viewContext = inject(viewContextKey, null)
const { showTrigger, toggle } = useCollapse(collapsed, props, emits)
// Collapsed to 0 in a vertical View: cancel the following flex `gap` so the
// content slides up flush. Otherwise leave the margin to the consumer's CSS.
const headerStyle = computed<CSSProperties | undefined>(() =>
  collapsed.value && viewContext?.direction.value === 'vertical'
    ? { marginBlockEnd: negateCssSize(viewContext.gap.value) }
    : undefined,
)
</script>
