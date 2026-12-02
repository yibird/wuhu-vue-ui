<script setup lang="ts">
import { ref } from 'vue'
import { CommandMenu } from '@wuhu-vue-ui/command-menu'
import type { CommandMenuItem } from '@wuhu-vue-ui/command-menu'

const open = ref(false)
const message = ref('点击按钮打开自定义面板')

const items: CommandMenuItem[] = [
  { key: 'new-file', label: '新建文件', description: '创建一个空白文档', group: '文件' },
  { key: 'new-folder', label: '新建文件夹', description: '在当前目录创建文件夹', group: '文件' },
  { key: 'search', label: '全局搜索', description: '搜索项目内所有内容', group: '导航' },
  { key: 'settings', label: '打开设置', description: '调整编辑器与主题偏好', group: '导航' },
]

function handleSelect(item: CommandMenuItem) {
  message.value = `已选择「${item.label}」`
}
</script>

<template>
  <div class="command-menu-custom">
    <button type="button" class="command-menu-custom__trigger" @click="open = true">
      打开自定义面板
    </button>
    <p class="command-menu-custom__hint">{{ message }}</p>

    <CommandMenu v-model:open="open" :items="items" :width="560" @select="handleSelect">
      <template #header="{ close }">
        <div class="command-menu-custom__header">
          <span class="command-menu-custom__badge">⌘</span>
          <strong>编辑器命令</strong>
          <button
            type="button"
            class="command-menu-custom__close"
            aria-label="关闭命令面板"
            @click="close"
          >
            ✕
          </button>
        </div>
      </template>

      <template #item="{ item, active }">
        <span class="command-menu-custom__row" :class="{ 'is-active': active }">
          <span class="command-menu-custom__label">{{ item.label }}</span>
          <small v-if="item.description">{{ item.description }}</small>
        </span>
      </template>

      <template #footer>
        <span>自定义底部：Enter 执行 · Esc 退出</span>
      </template>
    </CommandMenu>
  </div>
</template>

<style lang="less">
.command-menu-custom {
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

  &__header {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    font-size: 13px;
  }

  &__badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 6px;
    background: color-mix(in srgb, currentcolor 8%, transparent);
    font-size: 12px;
  }

  &__close {
    margin-left: auto;
    border: none;
    background: transparent;
    color: inherit;
    opacity: 0.65;
    font: inherit;
    cursor: pointer;

    &:hover {
      opacity: 1;
    }
  }

  &__row {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__label {
    font-weight: 500;
  }

  &__row small {
    opacity: 0.65;
    font-size: 11.5px;
  }
}
</style>
