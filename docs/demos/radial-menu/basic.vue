<script setup lang="ts">
import { computed, h, ref } from 'vue'
import {
  RadialMenu,
  type RadialMenuItem,
  type RadialMenuSelectDetails,
} from '@wuhu-vue-ui/radial-menu'

function icon(paths: string[]) {
  return h(
    'svg',
    { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9 },
    paths.map((d) => h('path', { d, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
  )
}

const SWATCHES = [
  { key: 'slate', label: '石板灰', swatch: '#748096' },
  { key: 'cyan', label: '青空蓝', swatch: '#06b6d4' },
  { key: 'indigo', label: '靛青紫', swatch: '#6366f1' },
  { key: 'violet', label: '薰衣草', swatch: '#a855f7' },
  { key: 'pink', label: '洋红粉', swatch: '#ec4899' },
  { key: 'coral', label: '珊瑚红', swatch: '#f43f5e' },
  { key: 'orange', label: '活力橙', swatch: '#f97316' },
  { key: 'amber', label: '琥珀黄', swatch: '#eab308' },
  { key: 'emerald', label: '翡翠绿', swatch: '#10b981' },
  { key: 'blue', label: '晴海蓝', swatch: '#3b82f6' },
]

const currentColor = ref('#06b6d4')
const message = ref('将指针悬停在不同扇区，或在“颜色”外环点击色块')

const items = computed<RadialMenuItem[]>(() => [
  {
    key: 'folder',
    label: '文件夹',
    description: '新建目录分组',
    icon: icon(['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z']),
    iconColor: '#f59e0b',
  },
  {
    key: 'file',
    label: '新建文件',
    description: '创建空白文档',
    icon: icon([
      'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z',
      'M14 3v5h5',
      'M12 11v6',
      'M9 14h6',
    ]),
    iconColor: '#60a5fa',
  },
  {
    key: 'topic',
    label: '主题',
    description: '添加主题标签',
    icon: icon(['M4 9h16', 'M4 15h16', 'M10 3L8 21', 'M16 3l-2 18']),
    iconColor: '#818cf8',
  },
  {
    key: 'color',
    label: '颜色',
    description: '换一种颜色',
    icon: h(
      'svg',
      {
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.85,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      [
        h('path', {
          d: 'M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z',
        }),
        h('circle', { cx: 13.5, cy: 6.5, r: 0.9, fill: 'currentColor' }),
        h('circle', { cx: 17.5, cy: 10.5, r: 0.9, fill: 'currentColor' }),
        h('circle', { cx: 8.5, cy: 7.5, r: 0.9, fill: 'currentColor' }),
        h('circle', { cx: 6.5, cy: 12.5, r: 0.9, fill: 'currentColor' }),
      ],
    ),
    iconColor: '#c7d2fe',
    children: [
      {
        key: 'reset',
        label: '恢复默认',
        description: '重置颜色',
        icon: icon(['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5']),
      },
      {
        key: 'pipette',
        label: '取色器',
        description: '吸取颜色',
        icon: icon([
          'M19.5 4.5a2.12 2.12 0 0 0-3 0l-2 2 3 3 2-2a2.12 2.12 0 0 0 0-3z',
          'M14.5 6.5L5 16l-1 4 4-1 9.5-9.5',
        ]),
        iconColor: '#ec4899',
      },
      ...SWATCHES.map((s) => ({
        key: s.key,
        label: s.label,
        description: '换一种颜色',
        swatch: s.swatch,
        checked: currentColor.value === s.swatch,
      })),
    ],
  },
  {
    key: 'quote',
    label: '引用',
    description: '添加节点引用',
    icon: icon([
      'M10 13a4 4 0 0 0 5.66 0l2.83-2.83a4 4 0 0 0-5.66-5.66L11.4 5.9',
      'M14 11a4 4 0 0 0-5.66 0L5.5 13.83a4 4 0 0 0 5.66 5.66l1.4-1.4',
    ]),
    iconColor: '#a78bfa',
  },
  {
    key: 'note',
    label: '备注',
    description: '补充说明文字',
    icon: icon([
      'M5 4h14a1 1 0 0 1 1 1v10l-5 5H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
      'M8 9h8',
      'M8 13h5',
    ]),
    iconColor: '#fbbf24',
  },
])

function onSelect({ item, parent }: RadialMenuSelectDetails) {
  if (item.swatch) {
    currentColor.value = item.swatch
    message.value = `已选中颜色：${item.label}（${item.swatch}）`
  } else if (item.key === 'reset') {
    currentColor.value = '#06b6d4'
    message.value = '已恢复默认颜色'
  } else {
    message.value = parent ? `选中：${parent.label} / ${item.label}` : `选中：${item.label}`
  }
}
</script>

<template>
  <div class="doc-radial-basic">
    <div class="doc-radial-basic__stage">
      <RadialMenu
        inline
        theme="dark"
        :items="items"
        default-active-key="color"
        @select="onSelect"
      />
    </div>
    <p class="doc-radial-basic__result">
      <span class="doc-radial-basic__dot" :style="{ background: currentColor }" />
      {{ message }}
    </p>
  </div>
</template>

<style scoped>
.doc-radial-basic {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.doc-radial-basic__stage {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  border-radius: 14px;
  background: radial-gradient(circle at 50% 45%, #1a1d26, #0e1015);
}

.doc-radial-basic__result {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.doc-radial-basic__dot {
  width: 12px;
  height: 12px;
  border-radius: 4px;
}
</style>
