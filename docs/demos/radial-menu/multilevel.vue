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

const exportIcon = makeIcon([
  h('path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }),
  h('path', { d: 'm17 8-5-5-5 5' }),
  h('path', { d: 'M12 3v12' }),
])
const imageIcon = makeIcon([
  h('rect', { width: 18, height: 18, x: 3, y: 3, rx: 2 }),
  h('circle', { cx: 9, cy: 9, r: 2 }),
  h('path', { d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21' }),
])
const codeIcon = makeIcon([
  h('polyline', { points: '16 18 22 12 16 6' }),
  h('polyline', { points: '8 6 2 12 8 18' }),
])
const docIcon = makeIcon([
  h('path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' }),
  h('polyline', { points: '14 2 14 8 20 8' }),
])
const layoutIcon = makeIcon([
  h('rect', { width: 18, height: 18, x: 3, y: 3, rx: 2 }),
  h('path', { d: 'M3 9h18' }),
  h('path', { d: 'M9 21V9' }),
])
const alignIcon = makeIcon([
  h('line', { x1: 21, x2: 3, y1: 6, y2: 6 }),
  h('line', { x1: 15, x2: 3, y1: 12, y2: 12 }),
  h('line', { x1: 17, x2: 3, y1: 18, y2: 18 }),
])
const layersIcon = makeIcon([
  h('polygon', { points: '12 2 2 7 12 12 22 7 12 2' }),
  h('polyline', { points: '2 17 12 22 22 17' }),
  h('polyline', { points: '2 12 12 17 22 12' }),
])
const sparkIcon = makeIcon([
  h('path', {
    d: 'M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z',
  }),
])

const items: RadialMenuItem[] = [
  {
    key: 'export',
    label: '导出',
    description: '选择导出类别',
    icon: exportIcon,
    iconColor: '#10b981',
    children: [
      {
        key: 'export-image',
        label: '图片',
        description: '点击进入图片格式（3–4 级）',
        icon: imageIcon,
        iconColor: '#38bdf8',
        children: [
          {
            key: 'png',
            label: 'PNG',
            description: '选择清晰度倍率',
            icon: imageIcon,
            iconColor: '#38bdf8',
            children: [
              { key: 'png-1x', label: '1x' },
              { key: 'png-2x', label: '2x' },
              { key: 'png-3x', label: '3x' },
            ],
          },
          {
            key: 'svg',
            label: 'SVG',
            description: '矢量图形',
            icon: sparkIcon,
            iconColor: '#a855f7',
          },
          {
            key: 'webp',
            label: 'WebP',
            description: '高压缩位图',
            icon: imageIcon,
            iconColor: '#22c55e',
          },
        ],
      },
      {
        key: 'export-doc',
        label: '文档',
        description: '点击进入文档格式',
        icon: docIcon,
        iconColor: '#f59e0b',
        children: [
          { key: 'pdf', label: 'PDF', icon: docIcon, iconColor: '#ef4444' },
          { key: 'md', label: 'Markdown', icon: codeIcon, iconColor: '#6366f1' },
          { key: 'docx', label: 'Word', icon: docIcon, iconColor: '#3b82f6' },
        ],
      },
      { key: 'export-json', label: 'JSON', description: '直接导出数据', icon: codeIcon },
    ],
  },
  {
    key: 'layout',
    label: '排版',
    description: '节点布局与对齐',
    icon: layoutIcon,
    iconColor: '#6366f1',
    children: [
      {
        key: 'align',
        label: '对齐',
        description: '点击进入对齐方式',
        icon: alignIcon,
        iconColor: '#818cf8',
        children: [
          { key: 'align-left', label: '左对齐', icon: alignIcon },
          { key: 'align-center', label: '居中', icon: alignIcon },
          { key: 'align-right', label: '右对齐', icon: alignIcon },
          { key: 'align-justify', label: '两端', icon: alignIcon },
        ],
      },
      { key: 'auto-grid', label: '网格', description: '自动栅格对齐', icon: layoutIcon },
    ],
  },
  {
    key: 'layers',
    label: '图层',
    description: '调整叠放顺序',
    icon: layersIcon,
    iconColor: '#f59e0b',
    children: [
      { key: 'top', label: '置顶' },
      { key: 'up', label: '上移' },
      { key: 'down', label: '下移' },
      { key: 'bottom', label: '置底' },
    ],
  },
  {
    key: 'ai',
    label: '智能美化',
    description: '一键优化配色与间距',
    icon: sparkIcon,
    iconColor: '#ec4899',
  },
]

const selectedPath = ref('悬停“导出”后点击外环带圆点的“图片”，可下钻至第 3/4 级；点击中心圆盘返回')

function handleSelect({ path }: RadialMenuSelectDetails) {
  selectedPath.value = `已选中路径：${path.map((node) => node.label).join(' → ')}`
}
</script>

<template>
  <div class="doc-radial-multi">
    <div class="doc-radial-multi__stage">
      <RadialMenu
        inline
        theme="dark"
        :items="items"
        default-active-key="export"
        default-title="多级菜单"
        default-description="支持无限下钻"
        @select="handleSelect"
      />
    </div>
    <p class="doc-radial-multi__result">{{ selectedPath }}</p>
  </div>
</template>

<style scoped>
.doc-radial-multi {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.doc-radial-multi__stage {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  border-radius: 14px;
  background: radial-gradient(circle at 50% 45%, #1a1d26, #0e1015);
}

.doc-radial-multi__result {
  margin: 0;
  font-size: 13px;
}
</style>
