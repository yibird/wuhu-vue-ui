<script setup lang="ts">
import { h, ref, type Component } from 'vue'
import { CommandMenu } from '@wuhu-vue-ui/command-menu'
import type { CommandMenuItem } from '@wuhu-vue-ui/command-menu'

function svgIcon(paths: string[]): Component {
  return () =>
    h(
      'svg',
      {
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.75,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      paths.map((d) => h('path', { d })),
    )
}

const FilePlusIcon = svgIcon([
  'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
  'M14 2v6h6',
  'M12 18v-6',
  'M9 15h6',
])

const TerminalIcon = svgIcon(['M4 17l6-5-6-5', 'M12 19h8'])

const RocketIcon = svgIcon([
  'M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z',
  'M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z',
  'M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0',
  'M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5',
])

const UsersIcon = svgIcon([
  'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
  'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  'M22 21v-2a4 4 0 0 0-3-3.87',
  'M16 3.13a4 4 0 0 1 0 7.75',
])

const SettingsIcon = svgIcon([
  'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
])

const open = ref(false)
const message = ref('支持传入 SVG 图标组件或简短字符作为菜单项图标')

const items: CommandMenuItem[] = [
  {
    key: 'new-doc',
    label: '新建文档',
    description: '创建空白 Markdown 文档',
    group: '常用操作',
    icon: FilePlusIcon,
    keywords: ['create', 'file', 'document'],
    shortcut: 'N D',
  },
  {
    key: 'terminal',
    label: '打开终端',
    description: '在当前工作区启动命令行会话',
    group: '常用操作',
    icon: TerminalIcon,
    keywords: ['shell', 'console'],
    shortcut: '⌃ `',
  },
  {
    key: 'deploy',
    label: '部署到生产环境',
    description: '触发构建并发布最新分支',
    group: '常用操作',
    icon: RocketIcon,
    keywords: ['release', 'publish'],
    shortcut: '⇧ P',
  },
  {
    key: 'members',
    label: '成员与权限',
    description: '邀请协作者并分配角色',
    group: '工作区',
    icon: UsersIcon,
    shortcut: 'G M',
  },
  {
    key: 'preferences',
    label: '偏好设置',
    description: '管理主题、快捷键与通知',
    group: '工作区',
    icon: SettingsIcon,
    shortcut: '⌘ ,',
  },
  {
    key: 'tag-frontend',
    label: '跳转到 #frontend 频道',
    description: '使用纯字符作为轻量图标',
    group: '字符图标',
    icon: '#',
  },
  {
    key: 'cmd-palette',
    label: '查看全部快捷键',
    description: '展示所有可用键盘组合',
    group: '字符图标',
    icon: '⌘',
  },
]

function handleSelect(item: CommandMenuItem) {
  message.value = `已执行「${item.label}」`
}
</script>

<template>
  <div class="command-menu-icons">
    <button type="button" class="command-menu-icons__trigger" @click="open = true">
      打开带图标的命令面板
    </button>
    <p class="command-menu-icons__hint">{{ message }}</p>

    <CommandMenu
      v-model:open="open"
      :items="items"
      placeholder="搜索命令、页面或频道..."
      @select="handleSelect"
    />
  </div>
</template>

<style lang="less">
.command-menu-icons {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--w-color-border);
  border-radius: var(--w-radius-lg, 12px);
  background: var(--w-color-surface);

  &__trigger {
    padding: 7px 12px;
    border: 1px solid var(--w-color-border-strong);
    border-radius: var(--w-radius-sm, 6px);
    background: var(--w-color-surface-elevated);
    color: var(--w-color-text);
    font: inherit;
    cursor: pointer;

    &:focus-visible {
      outline: var(--w-focus-ring-width, 2px) solid var(--w-focus-ring-color);
      outline-offset: var(--w-focus-ring-offset, 2px);
    }
  }

  &__hint {
    margin: 0;
    color: var(--w-color-text-tertiary);
    font-size: var(--w-font-size-xs, 12px);
  }
}
</style>
