<script setup lang="ts">
import { ref } from 'vue'
import { CommandMenu } from '@wuhu-vue-ui/command-menu'
import type { CommandMenuItem, CommandMenuKey } from '@wuhu-vue-ui/command-menu'

const open = ref(false)
const selected = ref<CommandMenuKey>()

const items: CommandMenuItem[] = Array.from({ length: 600 }, (_, index) => ({
  key: `command-${index}`,
  label: `命令 ${String(index + 1).padStart(3, '0')}`,
  description: index % 5 === 0 ? `第 ${index + 1} 条命令` : undefined,
  group: `第 ${Math.floor(index / 100) + 1} 组`,
}))
</script>

<template>
  <div class="command-virtual-demo">
    <div class="command-virtual-demo__bar">
      <button type="button" class="button button--primary button--small" @click="open = true">
        打开 600 条命令
      </button>
      <span class="hint">
        滚动观察滚动条高度与真实渲染行数；输入关键词可过滤，方向键会自动滚动到目标项。
      </span>
    </div>

    <CommandMenu
      v-model:open="open"
      v-model:value="selected"
      :items="items"
      virtual
      placeholder="搜索 600 条命令..."
    />
  </div>
</template>

<style lang="less">
.command-virtual-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--w-color-border);
  border-radius: var(--w-radius-lg, 12px);
  background: var(--w-color-surface);

  &__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
}
</style>
