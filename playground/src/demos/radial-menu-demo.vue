<script setup lang="ts">
import { computed, h, ref } from 'vue'
import {
  RadialMenu,
  type RadialMenuItem,
  type RadialMenuSelectDetails,
  type RadialMenuSize,
  type RadialMenuTheme,
} from '@wuhu-vue-ui/radial-menu'

function svgIcon(paths: string[]) {
  return h(
    'svg',
    { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9 },
    paths.map((d) => h('path', { d, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
  )
}

const folderIcon = svgIcon([
  'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z',
])
const filePlusIcon = svgIcon([
  'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z',
  'M14 3v5h5',
  'M12 11v6',
  'M9 14h6',
])
const hashIcon = svgIcon(['M4 9h16', 'M4 15h16', 'M10 3L8 21', 'M16 3l-2 18'])
const paletteIcon = h(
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
)
const quoteIcon = svgIcon([
  'M10 13a4 4 0 0 0 5.66 0l2.83-2.83a4 4 0 0 0-5.66-5.66L11.4 5.9',
  'M14 11a4 4 0 0 0-5.66 0L5.5 13.83a4 4 0 0 0 5.66 5.66l1.4-1.4',
])
const noteIcon = svgIcon([
  'M5 4h14a1 1 0 0 1 1 1v10l-5 5H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
  'M8 9h8',
  'M8 13h5',
])
const resetIcon = svgIcon(['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'])
const pipetteIcon = svgIcon([
  'M19.5 4.5a2.12 2.12 0 0 0-3 0l-2 2 3 3 2-2a2.12 2.12 0 0 0 0-3z',
  'M14.5 6.5L5 16l-1 4 4-1 9.5-9.5',
])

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

const selectedColor = ref('#06b6d4')
const wheelTheme = ref<RadialMenuTheme>('dark')
const wheelSize = ref<RadialMenuSize>('medium')
const lastAction = ref('悬停“颜色”扇区或在右侧画布点击鼠标右键体验')

const items = computed<RadialMenuItem[]>(() => [
  {
    key: 'folder',
    label: '文件夹',
    description: '新建目录分组',
    icon: folderIcon,
    iconColor: '#f59e0b',
  },
  {
    key: 'new-file',
    label: '新建文件',
    description: '创建空白节点',
    icon: filePlusIcon,
    iconColor: '#60a5fa',
  },
  {
    key: 'topic',
    label: '主题',
    description: '切换主题标签',
    icon: hashIcon,
    iconColor: '#818cf8',
  },
  {
    key: 'color',
    label: '颜色',
    description: '换一种颜色',
    icon: paletteIcon,
    iconColor: '#c7d2fe',
    children: [
      { key: 'reset-color', label: '恢复默认', description: '清除节点颜色', icon: resetIcon },
      {
        key: 'eyedropper',
        label: '取色器',
        description: '吸取画布颜色',
        icon: pipetteIcon,
        iconColor: '#ec4899',
      },
      ...SWATCHES.map((s) => ({
        key: s.key,
        label: s.label,
        description: '换一种颜色',
        swatch: s.swatch,
        checked: selectedColor.value === s.swatch,
      })),
    ],
  },
  {
    key: 'quote',
    label: '引用',
    description: '建立双向关联',
    icon: quoteIcon,
    iconColor: '#a78bfa',
  },
  {
    key: 'note',
    label: '备注',
    description: '添加节点批注',
    icon: noteIcon,
    iconColor: '#fbbf24',
  },
])

function handleSelect({ item, parent }: RadialMenuSelectDetails) {
  if (item.swatch) {
    selectedColor.value = item.swatch
    lastAction.value = `已切换颜色：${item.label} (${item.swatch})`
    return
  }
  if (item.key === 'reset-color') {
    selectedColor.value = '#06b6d4'
    lastAction.value = '已恢复默认颜色'
    return
  }
  lastAction.value = parent
    ? `执行子操作：${parent.label} / ${item.label}`
    : `执行操作：${item.label}`
}
</script>

<template>
  <div class="radial-demo">
    <div class="radial-demo__bar">
      <div class="radial-demo__status">
        <span class="radial-demo__swatch" :style="{ background: selectedColor }" />
        <span>{{ lastAction }}</span>
      </div>
      <div class="radial-demo__controls">
        <button
          v-for="s in ['small', 'medium', 'large'] as const"
          :key="s"
          type="button"
          class="radial-demo__btn"
          :class="{ 'is-active': wheelSize === s }"
          @click="wheelSize = s"
        >
          {{ s }}
        </button>
        <button
          type="button"
          class="radial-demo__btn"
          :class="{ 'is-active': wheelTheme === 'dark' }"
          @click="wheelTheme = 'dark'"
        >
          暗色轮盘
        </button>
        <button
          type="button"
          class="radial-demo__btn"
          :class="{ 'is-active': wheelTheme === 'light' }"
          @click="wheelTheme = 'light'"
        >
          亮色轮盘
        </button>
      </div>
    </div>

    <div class="radial-demo__grid">
      <section class="radial-demo__stage" :class="{ 'is-dark-stage': wheelTheme === 'dark' }">
        <header class="radial-demo__stage-title">内联轮盘（含外圈子菜单）</header>
        <div class="radial-demo__stage-body">
          <RadialMenu
            inline
            :items="items"
            :size="wheelSize"
            :theme="wheelTheme"
            default-active-key="color"
            default-title="节点操作"
            default-description="移动指针选择"
            @select="handleSelect"
          />
        </div>
      </section>

      <section class="radial-demo__stage">
        <header class="radial-demo__stage-title">右键唤起（支持数字键 1–6 / 方向键 / Esc）</header>
        <RadialMenu
          :items="items"
          :size="wheelSize"
          :theme="wheelTheme"
          trigger="contextmenu"
          default-title="画布菜单"
          default-description="选择操作"
          @select="handleSelect"
        >
          <div class="radial-demo__canvas">
            <div class="radial-demo__node" :style="{ borderColor: selectedColor }">
              <span class="radial-demo__node-dot" :style="{ background: selectedColor }" />
              <span>在此区域任意位置点击鼠标右键</span>
            </div>
            <p class="radial-demo__hint">
              支持径向射线命中、视口边缘自动防溢出，以及键盘 1–6 快捷键。
            </p>
          </div>
        </RadialMenu>
      </section>
    </div>
  </div>
</template>

<style scoped>
.radial-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.radial-demo__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--w-border-color, rgba(15, 23, 42, 0.1));
  background: var(--w-bg-subtle, rgba(15, 23, 42, 0.03));
  font-size: 13px;
}

.radial-demo__status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.radial-demo__swatch {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  flex-shrink: 0;
}

.radial-demo__controls {
  display: inline-flex;
  gap: 6px;
}

.radial-demo__btn {
  padding: 5px 12px;
  border-radius: 7px;
  border: 1px solid var(--w-border-color, rgba(15, 23, 42, 0.14));
  background: transparent;
  color: inherit;
  font-size: 12px;
  cursor: pointer;
}

.radial-demo__btn.is-active {
  border-color: #6366f1;
  background: #6366f1;
  color: #ffffff;
}

.radial-demo__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 16px;
}

.radial-demo__stage {
  border-radius: 14px;
  border: 1px solid var(--w-border-color, rgba(15, 23, 42, 0.1));
  background: var(--w-bg-elevated, #ffffff);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.radial-demo__stage.is-dark-stage {
  background: radial-gradient(circle at 50% 45%, #191c25, #0e1015);
  border-color: rgba(255, 255, 255, 0.08);
  color: #e5e7eb;
}

.radial-demo__stage-title {
  padding: 10px 14px;
  font-size: 12px;
  font-weight: 500;
  opacity: 0.72;
  border-bottom: 1px solid rgba(128, 128, 128, 0.14);
}

.radial-demo__stage-body {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  min-height: 440px;
}

.radial-demo__canvas {
  min-height: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  background-image: radial-gradient(rgba(128, 128, 128, 0.22) 1px, transparent 1px);
  background-size: 20px 20px;
  cursor: context-menu;
}

.radial-demo__node {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
  border-radius: 10px;
  border: 2px solid #06b6d4;
  background: var(--w-bg-elevated, rgba(255, 255, 255, 0.9));
  font-size: 14px;
  font-weight: 500;
  box-shadow: 0 8px 20px -8px rgba(15, 23, 42, 0.25);
}

.radial-demo__node-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.radial-demo__hint {
  margin: 0;
  font-size: 12px;
  opacity: 0.68;
  text-align: center;
}
</style>
