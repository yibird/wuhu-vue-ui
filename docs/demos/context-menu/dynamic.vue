<script setup lang="ts">
import { h, ref } from 'vue'
import { ContextMenu } from '@wuhu-vue-ui/context-menu'
import type {
  ContextMenuExpose,
  ContextMenuItem,
  ContextMenuSelectDetails,
} from '@wuhu-vue-ui/context-menu'

interface FileItem {
  id: number
  name: string
  ext: 'DOC' | 'XLS' | 'MD' | 'FIG'
  meta: string
  locked: boolean
  pinned?: boolean
}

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

const openIcon = makeIcon([
  h('path', { d: 'M15 3h6v6' }),
  h('path', { d: 'M10 14 21 3' }),
  h('path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }),
])
const editIcon = makeIcon([
  h('path', { d: 'M12 20h9' }),
  h('path', { d: 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z' }),
])
const copyIcon = makeIcon([
  h('rect', { x: 9, y: 9, width: 13, height: 13, rx: 2 }),
  h('path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }),
])
const lockIcon = makeIcon([
  h('rect', { width: 18, height: 11, x: 3, y: 11, rx: 2 }),
  h('path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }),
])
const unlockIcon = makeIcon([
  h('rect', { width: 18, height: 11, x: 3, y: 11, rx: 2 }),
  h('path', { d: 'M7 11V7a5 5 0 0 1 9.9-1' }),
])
const pinIcon = makeIcon([
  h('path', { d: 'M12 17v5' }),
  h('path', {
    d: 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z',
  }),
])
const trashIcon = makeIcon([
  h('path', { d: 'M3 6h18' }),
  h('path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }),
  h('path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }),
])

const initialFiles = (): FileItem[] => [
  {
    id: 1,
    name: '产品需求文档 v2.4',
    ext: 'DOC',
    meta: '1.8 MB · 10 分钟前 · 产品组',
    locked: false,
    pinned: true,
  },
  {
    id: 2,
    name: 'Q4 发布排期总表',
    ext: 'XLS',
    meta: '642 KB · 昨天 18:20 · 研发效能',
    locked: true,
  },
  {
    id: 3,
    name: '设计系统视觉规范',
    ext: 'FIG',
    meta: '14.2 MB · 3 天前 · 设计组',
    locked: false,
  },
  {
    id: 4,
    name: '架构评审会议纪要',
    ext: 'MD',
    meta: '96 KB · 1 周前 · 技术委员会',
    locked: false,
  },
]

const files = ref<FileItem[]>(initialFiles())
const menu = ref<ContextMenuExpose>()
const activeId = ref<number | null>(null)
const current = ref<FileItem | null>(null)
const message = ref('在任意文件行点击鼠标右键，菜单会根据当前行状态实时生成')

function resolveItems(): ContextMenuItem[] {
  const row = current.value
  if (!row) return []

  return [
    { key: 'open', label: '预览打开', icon: openIcon },
    {
      key: 'pin',
      label: row.pinned ? '取消置顶' : '置顶文件',
      icon: pinIcon,
    },
    {
      key: 'toggle-lock',
      label: row.locked ? '解除只读锁定' : '设为只读锁定',
      icon: row.locked ? unlockIcon : lockIcon,
    },
    { type: 'divider' },
    {
      key: 'rename',
      label: '重命名',
      icon: editIcon,
      suffix: h('kbd', 'F2'),
      disabled: row.locked,
    },
    {
      key: 'duplicate',
      label: '创建副本',
      icon: copyIcon,
      suffix: h('kbd', '⌘D'),
      disabled: row.locked,
    },
    { type: 'divider' },
    {
      key: 'delete',
      label: '移至回收站',
      icon: trashIcon,
      danger: true,
      disabled: row.locked,
    },
  ]
}

function openMenu(event: MouseEvent, row: FileItem) {
  current.value = row
  activeId.value = row.id
  menu.value?.open(event)
}

function handleSelect({ item }: ContextMenuSelectDetails) {
  const row = current.value
  if (!row || !('key' in item) || !('label' in item)) return

  if (item.key === 'toggle-lock') {
    row.locked = !row.locked
    message.value = row.locked
      ? `已锁定「${row.name}」，再次右键可见编辑项已禁用`
      : `已解锁「${row.name}」，再次右键可恢复编辑`
    return
  }

  if (item.key === 'pin') {
    row.pinned = !row.pinned
    message.value = row.pinned ? `已置顶「${row.name}」` : `已取消置顶「${row.name}」`
    return
  }

  if (item.key === 'duplicate') {
    const nextId = Math.max(0, ...files.value.map((f) => f.id)) + 1
    files.value.push({
      ...row,
      id: nextId,
      name: `${row.name} 副本`,
      meta: '刚刚 · 本地副本',
      pinned: false,
    })
    message.value = `已创建「${row.name} 副本」`
    return
  }

  if (item.key === 'delete') {
    files.value = files.value.filter((f) => f.id !== row.id)
    message.value = `已将「${row.name}」移至回收站`
    return
  }

  message.value = `${row.name} · ${item.label}`
}

function handleClose() {
  activeId.value = null
}

function resetDemo() {
  files.value = initialFiles()
  message.value = '已重置文件列表'
}
</script>

<template>
  <ContextMenu ref="menu" :items="resolveItems" @select="handleSelect" @close="handleClose" />

  <div class="cm-dynamic">
    <div class="cm-dynamic__header">
      <div class="cm-dynamic__title">
        <span>项目文档</span>
        <span class="cm-dynamic__count">{{ files.length }}</span>
      </div>
      <span class="cm-dynamic__tip">右键任意行体验动态权限与状态切换</span>
    </div>

    <div class="cm-dynamic__list" role="list">
      <div
        v-for="row in files"
        :key="row.id"
        role="listitem"
        class="cm-dynamic__row"
        :class="{ 'is-active': activeId === row.id, 'is-locked': row.locked }"
        @contextmenu.prevent="openMenu($event, row)"
      >
        <span class="cm-dynamic__badge" :data-ext="row.ext">{{ row.ext }}</span>

        <div class="cm-dynamic__info">
          <div class="cm-dynamic__name">
            <span>{{ row.name }}</span>
            <span v-if="row.pinned" class="cm-dynamic__pin">置顶</span>
          </div>
          <div class="cm-dynamic__meta">{{ row.meta }}</div>
        </div>

        <span class="cm-dynamic__status" :class="row.locked ? 'is-locked' : 'is-editable'">
          <span class="cm-dynamic__status-dot" />
          {{ row.locked ? '只读锁定' : '可编辑' }}
        </span>
      </div>
    </div>

    <div class="cm-dynamic__footer">
      <span class="cm-dynamic__log">{{ message }}</span>
      <button type="button" class="cm-dynamic__reset" @click="resetDemo">重置</button>
    </div>
  </div>
</template>

<style scoped lang="less">
.cm-dynamic {
  border: 1px solid var(--w-color-border, rgba(15, 23, 42, 0.1));
  border-radius: 12px;
  background: var(--w-color-surface, #ffffff);
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.cm-dynamic__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--w-color-border-subtle, rgba(15, 23, 42, 0.07));
  background: var(--w-color-surface-subtle, rgba(15, 23, 42, 0.025));
}

.cm-dynamic__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--w-color-text, #18181b);
}

.cm-dynamic__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--w-color-border-subtle, rgba(15, 23, 42, 0.08));
  color: var(--w-color-text-secondary, #52525b);
  font-size: 11px;
  font-weight: 500;
}

.cm-dynamic__tip {
  font-size: 12px;
  color: var(--w-color-text-tertiary, #71717a);
}

.cm-dynamic__list {
  display: flex;
  flex-direction: column;
  padding: 6px;
  gap: 2px;
}

.cm-dynamic__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid transparent;
  cursor: context-menu;
  user-select: none;
  transition:
    background-color 120ms ease,
    border-color 120ms ease;

  &:hover {
    background: var(--w-color-surface-hover, rgba(15, 23, 42, 0.04));
  }

  &.is-active {
    background: color-mix(in srgb, var(--w-color-primary, #4f46e5) 9%, transparent);
    border-color: color-mix(in srgb, var(--w-color-primary, #4f46e5) 32%, transparent);
  }
}

.cm-dynamic__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  flex-shrink: 0;

  &[data-ext='DOC'] {
    background: rgba(59, 130, 246, 0.12);
    color: #3b82f6;
  }

  &[data-ext='XLS'] {
    background: rgba(16, 185, 129, 0.12);
    color: #10b981;
  }

  &[data-ext='FIG'] {
    background: rgba(168, 85, 247, 0.12);
    color: #a855f7;
  }

  &[data-ext='MD'] {
    background: rgba(245, 158, 11, 0.12);
    color: #d97706;
  }
}

.cm-dynamic__info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cm-dynamic__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--w-color-text, #18181b);
  line-height: 1.35;
}

.cm-dynamic__pin {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(79, 70, 229, 0.12);
  color: var(--w-color-primary, #4f46e5);
  font-size: 10.5px;
  font-weight: 500;
}

.cm-dynamic__meta {
  font-size: 12px;
  color: var(--w-color-text-tertiary, #71717a);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cm-dynamic__status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  flex-shrink: 0;

  &.is-editable {
    background: rgba(16, 185, 129, 0.1);
    color: #059669;

    .cm-dynamic__status-dot {
      background: #10b981;
    }
  }

  &.is-locked {
    background: rgba(245, 158, 11, 0.12);
    color: #d97706;

    .cm-dynamic__status-dot {
      background: #f59e0b;
    }
  }
}

.cm-dynamic__status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.cm-dynamic__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 14px;
  border-top: 1px solid var(--w-color-border-subtle, rgba(15, 23, 42, 0.07));
  background: var(--w-color-surface-subtle, rgba(15, 23, 42, 0.02));
  font-size: 12px;
  color: var(--w-color-text-secondary, #52525b);
}

.cm-dynamic__log {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cm-dynamic__reset {
  padding: 3px 10px;
  border-radius: 6px;
  border: 1px solid var(--w-color-border, rgba(15, 23, 42, 0.14));
  background: transparent;
  color: inherit;
  font-size: 11.5px;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--w-color-surface-hover, rgba(15, 23, 42, 0.06));
  }
}
</style>
