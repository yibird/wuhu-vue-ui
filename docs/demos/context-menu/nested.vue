<script setup lang="ts">
import { h, ref } from 'vue'
import { ContextMenu } from '@wuhu-vue-ui/context-menu'
import type {
  ContextMenuExpose,
  ContextMenuItem,
  ContextMenuSelectDetails,
} from '@wuhu-vue-ui/context-menu'

const menu = ref<ContextMenuExpose>()
const message = ref('在下方区域点击右键，悬浮或按 → 键展开多级子菜单')

const items: ContextMenuItem[] = [
  { type: 'header', label: '文档操作' },
  {
    key: 'back',
    label: '返回上一页',
    suffix: h('kbd', '⌘['),
  },
  {
    key: 'reload',
    label: '重新加载',
    suffix: h('kbd', '⌘R'),
  },
  { type: 'separator' },
  {
    key: 'more-tools',
    label: '更多工具',
    children: [
      {
        key: 'save-as',
        label: '另存为…',
        suffix: h('kbd', '⇧⌘S'),
      },
      { key: 'create-shortcut', label: '创建快捷方式' },
      { type: 'separator' },
      {
        key: 'export',
        label: '导出格式',
        children: [
          { type: 'header', label: '选择格式' },
          { key: 'export-pdf', label: 'PDF 文档' },
          { key: 'export-md', label: 'Markdown (.md)' },
          { key: 'export-png', label: '高清图片 (.png)' },
        ],
      },
      { key: 'devtools', label: '开发者工具', suffix: h('kbd', '⌥⌘I') },
    ],
  },
  {
    key: 'move-to',
    label: '移动到',
    children: [
      { key: 'folder-workspace', label: '当前工作区' },
      { key: 'folder-design', label: '设计资源库' },
      { key: 'folder-archive', label: '历史归档', disabled: true },
    ],
  },
  { type: 'separator' },
  {
    key: 'delete',
    label: '移至回收站',
    danger: true,
    suffix: h('kbd', '⌫'),
  },
]

function openMenu(event: MouseEvent) {
  menu.value?.open(event)
}

function handleSelect({ item }: ContextMenuSelectDetails) {
  if (!('label' in item)) return
  message.value = `已执行「${item.label}」（${String(item.key)}）`
}
</script>

<template>
  <ContextMenu ref="menu" :items="items" @select="handleSelect" />

  <div class="context-menu-nested-demo" @contextmenu.prevent="openMenu">
    <strong>右键点击打开嵌套菜单</strong>
    <span>支持悬停自动展开、视口边缘自动翻转，以及 → / ← / Esc 逐级键盘导航。</span>
  </div>
  <p class="hint">{{ message }}</p>
</template>

<style lang="less">
.context-menu-nested-demo {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 28px 24px;
  border: 1px dashed var(--w-color-border-strong);
  border-radius: var(--w-radius-lg, 12px);
  background: var(--w-color-surface-subtle);
  text-align: center;
  cursor: context-menu;

  strong {
    color: var(--w-color-text);
    font-size: var(--w-font-size-sm, 13px);
  }

  span {
    color: var(--w-color-text-tertiary);
    font-size: var(--w-font-size-xs, 12px);
  }
}
</style>
