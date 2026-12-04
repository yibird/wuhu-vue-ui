<script setup lang="ts">
import { h, ref } from 'vue'
import { ContextMenu } from '@wuhu-vue-ui/context-menu'
import type {
  ContextMenuExpose,
  ContextMenuItem,
  ContextMenuSelectDetails,
  ContextMenuSize,
} from '@wuhu-vue-ui/context-menu'

const menu = ref<ContextMenuExpose>()
const size = ref<ContextMenuSize>('medium')
const message = ref('先选择尺寸，再在下方卡片中点击右键预览')

const sizes: Array<{ value: ContextMenuSize; label: string }> = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium（默认）' },
  { value: 'large', label: 'Large' },
]

const items: ContextMenuItem[] = [
  { key: 'copy', label: '复制', suffix: h('kbd', '⌘C') },
  { key: 'paste', label: '粘贴', suffix: h('kbd', '⌘V') },
  {
    key: 'more',
    label: '更多操作',
    children: [
      { key: 'duplicate', label: '创建副本' },
      { key: 'export', label: '导出文件' },
    ],
  },
  { type: 'divider' },
  { key: 'delete', label: '删除', danger: true },
]

function openMenu(event: MouseEvent) {
  menu.value?.open(event)
}

function handleSelect({ item }: ContextMenuSelectDetails) {
  if (!('label' in item)) return
  message.value = `[${size.value}] 已选择「${item.label}」`
}
</script>

<template>
  <ContextMenu ref="menu" :items="items" :size="size" @select="handleSelect" />

  <div class="cm-sizes">
    <div class="cm-sizes__toolbar">
      <button
        v-for="option in sizes"
        :key="option.value"
        type="button"
        class="cm-sizes__btn"
        :class="{ 'is-active': size === option.value }"
        @click="size = option.value"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="cm-sizes__area" @contextmenu.prevent="openMenu">
      <strong>右键点击此处预览 {{ size }} 尺寸菜单</strong>
      <span>{{ message }}</span>
    </div>
  </div>
</template>

<style scoped lang="less">
.cm-sizes {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cm-sizes__toolbar {
  display: inline-flex;
  align-self: flex-start;
  gap: 4px;
  padding: 4px;
  border-radius: 10px;
  background: var(--w-color-surface-subtle, rgba(15, 23, 42, 0.05));
}

.cm-sizes__btn {
  padding: 5px 12px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--w-color-text-secondary, #52525b);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    color 120ms ease;

  &.is-active {
    background: var(--w-color-primary, #4f46e5);
    color: #ffffff;
  }
}

.cm-sizes__area {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 120px;
  padding: 20px;
  border: 1px dashed var(--w-color-border-strong, rgba(15, 23, 42, 0.2));
  border-radius: 12px;
  background: var(--w-color-surface-subtle, rgba(15, 23, 42, 0.025));
  cursor: context-menu;
  user-select: none;

  strong {
    font-size: 13.5px;
    color: var(--w-color-text, #18181b);
  }

  span {
    font-size: 12px;
    color: var(--w-color-text-tertiary, #71717a);
  }
}
</style>
