<template>
  <aside
    class="w-view-sider"
    :class="[
      {
        'w-view-sider-collapsed': collapsed,
        'w-view-sider-collapsed-zero': collapsedToZero,
      },
      props.classes?.root,
    ]"
    :style="[siderStyle, props.styles?.root]"
  >
    <div class="w-view-sider__body" :class="props.classes?.body" :style="props.styles?.body">
      <div
        :id="contentId"
        class="w-view-sider__content"
        :class="props.classes?.content"
        :style="[{ width: expandedWidth }, props.styles?.content]"
        :aria-hidden="collapsedToZero"
        :inert="collapsedToZero || undefined"
      >
        <slot :collapsed="collapsed" />
      </div>
    </div>

    <div
      v-if="showTrigger"
      class="w-view-sider__trigger"
      :class="props.classes?.trigger"
      :style="props.styles?.trigger"
    >
      <slot v-if="slots.trigger" name="trigger" :collapsed="collapsed" :toggle="toggle" />
      <button
        v-else
        type="button"
        class="w-view-sider__trigger-button"
        :class="props.classes?.triggerButton"
        :style="props.styles?.triggerButton"
        :aria-label="collapsed ? expandLabel : collapseLabel"
        :aria-controls="contentId"
        :aria-expanded="!collapsed"
        @click="toggle"
      >
        <ViewTriggerIcon
          direction="horizontal"
          :collapsed="collapsed"
          class="w-view-sider__trigger-icon"
          :class="props.classes?.triggerIcon"
          :style="props.styles?.triggerIcon"
        />
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, inject, useId, type CSSProperties } from 'vue'
import { isZeroCssSize, negateCssSize, toCssSize, viewContextKey } from './context'
import { useCollapse } from './useCollapse'
import ViewTriggerIcon from './view-trigger-icon.vue'
import type { ViewCollapseEmits, ViewSiderProps, ViewSiderSlots } from './types'

const props = withDefaults(defineProps<ViewSiderProps>(), {
  collapsible: false,
  trigger: true,
  width: 240,
  collapsedWidth: 0,
})

const collapseLabel = '收起侧栏'
const expandLabel = '展开侧栏'

const collapsed = defineModel<boolean>('collapsed', { default: false })
const emits = defineEmits<ViewCollapseEmits>()
const slots = defineSlots<ViewSiderSlots>()

const contentId = useId()
const viewContext = inject(viewContextKey, null)
const { showTrigger, toggle } = useCollapse(collapsed, props, emits)
const expandedWidth = computed(() => toCssSize(props.width))
const collapsedToZero = computed(() => collapsed.value && isZeroCssSize(props.collapsedWidth))

const siderStyle = computed<CSSProperties>(() => {
  const width = collapsed.value ? toCssSize(props.collapsedWidth) : expandedWidth.value
  const style: CSSProperties = { width, flexBasis: width }

  // Fully collapsed in a horizontal View: cancel the following flex `gap` so
  // the content slides in flush. Otherwise leave the margin to the consumer.
  if (collapsedToZero.value && viewContext?.direction.value === 'horizontal') {
    style.marginInlineEnd = negateCssSize(viewContext.gap.value)
  }

  return style
})
</script>
