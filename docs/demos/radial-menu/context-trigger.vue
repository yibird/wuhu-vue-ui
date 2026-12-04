<script setup lang="ts">
import { h, ref } from 'vue'
import {
  RadialMenu,
  type RadialMenuItem,
  type RadialMenuSelectDetails,
} from '@wuhu-vue-ui/radial-menu'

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

const copyIcon = makeIcon([
  h('rect', { x: 9, y: 9, width: 13, height: 13, rx: 2.5 }),
  h('path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }),
])

const cutIcon = makeIcon([
  h('circle', { cx: 6, cy: 6, r: 3 }),
  h('circle', { cx: 6, cy: 18, r: 3 }),
  h('path', { d: 'M20 4 8.12 15.88' }),
  h('path', { d: 'M14.47 14.48 20 20' }),
  h('path', { d: 'M8.12 8.12 12 12' }),
])

const tagIcon = makeIcon([
  h('path', {
    d: 'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
  }),
  h('circle', { cx: 7.5, cy: 7.5, r: 1.2, fill: 'currentColor', stroke: 'none' }),
])

const exportIcon = makeIcon([
  h('path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }),
  h('path', { d: 'm17 8-5-5-5 5' }),
  h('path', { d: 'M12 3v12' }),
])

const deleteIcon = makeIcon([
  h('path', { d: 'M3 6h18' }),
  h('path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }),
  h('path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }),
  h('path', { d: 'M10 11v6' }),
  h('path', { d: 'M14 11v6' }),
])

const items: RadialMenuItem[] = [
  { key: 'copy', label: '复制', description: '复制当前节点', icon: copyIcon, iconColor: '#3b82f6' },
  { key: 'cut', label: '剪切', description: '移动当前节点', icon: cutIcon, iconColor: '#8b5cf6' },
  {
    key: 'tag',
    label: '标签',
    description: '标记优先级',
    icon: tagIcon,
    iconColor: '#f59e0b',
    children: [
      { key: 'p0', label: 'P0 紧急', swatch: '#ef4444' },
      { key: 'p1', label: 'P1 高优', swatch: '#f97316' },
      { key: 'p2', label: 'P2 中等', swatch: '#eab308' },
      { key: 'p3', label: 'P3 普通', swatch: '#22c55e' },
      { key: 'p4', label: 'P4 低优', swatch: '#3b82f6' },
    ],
  },
  {
    key: 'export',
    label: '导出',
    description: '导出为图片或 JSON',
    icon: exportIcon,
    iconColor: '#10b981',
  },
  {
    key: 'delete',
    label: '删除',
    description: '移除当前节点',
    icon: deleteIcon,
    iconColor: '#ef4444',
  },
]

const log = ref('在下方虚线区域点击鼠标右键唤起径向菜单')

function handleSelect({ item, parent }: RadialMenuSelectDetails) {
  log.value = parent ? `触发：${parent.label} → ${item.label}` : `触发：${item.label}`
}
</script>

<template>
  <RadialMenu
    :items="items"
    trigger="contextmenu"
    default-title="画布操作"
    default-description="1–5 快捷触发"
    @select="handleSelect"
  >
    <div class="doc-radial-context">
      <strong>右键点击此处唤起轮盘</strong>
      <span>{{ log }}</span>
    </div>
  </RadialMenu>
</template>

<style scoped>
.doc-radial-context {
  height: 220px;
  border-radius: 12px;
  border: 1.5px dashed var(--vp-c-divider, rgba(128, 128, 128, 0.35));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: context-menu;
  user-select: none;
  font-size: 13px;
}
</style>
