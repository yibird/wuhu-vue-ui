<script setup lang="ts">
import { h, ref } from 'vue'
import { RadialMenu, type RadialMenuItem, type RadialMenuSize } from '@wuhu-vue-ui/radial-menu'

function makeIcon(children: ReturnType<typeof h>[]) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    children,
  )
}

const size = ref<RadialMenuSize>('medium')
const sizes: Array<{ value: RadialMenuSize; label: string }> = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium（默认）' },
  { value: 'large', label: 'Large' },
]

const items: RadialMenuItem[] = [
  {
    key: 'edit',
    label: '编辑',
    description: '修改当前内容',
    icon: makeIcon([
      h('path', { d: 'M12 20h9' }),
      h('path', { d: 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z' }),
    ]),
    iconColor: '#3b82f6',
  },
  {
    key: 'star',
    label: '收藏',
    description: '加入常用收藏',
    icon: makeIcon([
      h('polygon', {
        points:
          '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2',
      }),
    ]),
    iconColor: '#f59e0b',
  },
  {
    key: 'share',
    label: '分享',
    description: '生成协作链接',
    icon: makeIcon([
      h('circle', { cx: 18, cy: 5, r: 3 }),
      h('circle', { cx: 6, cy: 12, r: 3 }),
      h('circle', { cx: 18, cy: 19, r: 3 }),
      h('path', { d: 'm8.59 13.51 6.83 3.98' }),
      h('path', { d: 'm15.41 6.51-6.82 3.98' }),
    ]),
    iconColor: '#10b981',
  },
  {
    key: 'pin',
    label: '置顶',
    description: '固定到顶部',
    icon: makeIcon([
      h('path', { d: 'M12 17v5' }),
      h('path', {
        d: 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z',
      }),
    ]),
    iconColor: '#8b5cf6',
  },
  {
    key: 'archive',
    label: '归档',
    description: '移入历史归档',
    icon: makeIcon([
      h('rect', { width: 20, height: 5, x: 2, y: 3, rx: 1 }),
      h('path', { d: 'M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8' }),
      h('path', { d: 'M10 12h4' }),
    ]),
    iconColor: '#64748b',
  },
]
</script>

<template>
  <div class="doc-radial-sizes">
    <div class="doc-radial-sizes__toolbar">
      <button
        v-for="option in sizes"
        :key="option.value"
        type="button"
        class="doc-radial-sizes__btn"
        :class="{ 'is-active': size === option.value }"
        @click="size = option.value"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="doc-radial-sizes__stage">
      <RadialMenu
        inline
        :size="size"
        :items="items"
        default-title="尺寸预览"
        :default-description="size"
      />
    </div>
  </div>
</template>

<style scoped>
.doc-radial-sizes {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.doc-radial-sizes__toolbar {
  display: inline-flex;
  gap: 6px;
  padding: 4px;
  border-radius: 10px;
  background: var(--vp-c-bg-soft, rgba(128, 128, 128, 0.08));
}

.doc-radial-sizes__btn {
  padding: 5px 12px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: inherit;
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease;
}

.doc-radial-sizes__btn.is-active {
  background: #4f46e5;
  color: #ffffff;
}

.doc-radial-sizes__stage {
  min-height: 380px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
