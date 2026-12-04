<script setup lang="ts">
import { ref } from 'vue'
import { CommandMenu } from '@wuhu-vue-ui/command-menu'
import type { CommandMenuItem, CommandMenuKey } from '@wuhu-vue-ui/command-menu'

const open = ref(false)
const selected = ref<CommandMenuKey>()
const search = ref('')

const items: CommandMenuItem[] = [
  {
    key: 'dashboard',
    label: '工作台',
    description: '查看今日概览与关键指标',
    group: '导航',
    keywords: ['gongzuotai'],
  },
  {
    key: 'users',
    label: '用户管理',
    description: '搜索、编辑与停用用户',
    group: '导航',
    keywords: ['yonghuguanli'],
  },
  {
    key: 'release',
    label: '发起发布',
    description: '创建版本并通知相关负责人',
    group: '操作',
    keywords: ['faqifabu', 'deploy'],
  },
  {
    key: 'rollback',
    label: '版本回滚',
    description: '回退到上一个稳定版本',
    group: '操作',
    keywords: ['banbenhuigun'],
  },
  {
    key: 'settings',
    label: '系统设置',
    description: '主题、通知与安全策略',
    group: '设置',
    keywords: ['xitongshezhi'],
  },
  {
    key: 'billing',
    label: '账单与订阅',
    description: '查看发票并管理套餐',
    group: '设置',
    keywords: ['zhangdanyudingyue'],
  },
]

/** 查询词的字符按顺序出现在源文本中即可命中，宽松支持首字母缩写。 */
function fuzzyIncludes(source: string, query: string): boolean {
  if (!query) return true

  let cursor = 0
  for (const char of source) {
    if (char === query[cursor]) cursor += 1
    if (cursor === query.length) return true
  }
  return false
}

function filter(item: CommandMenuItem, query: string): boolean {
  const sources = [item.label, item.description, ...(item.keywords ?? [])]
    .filter((source): source is string => Boolean(source))
    .map((source) => source.toLowerCase())

  return sources.some((source) => source.includes(query) || fuzzyIncludes(source, query))
}

function handleSelect(item: CommandMenuItem) {
  selected.value = item.label
}
</script>

<template>
  <div class="command-filter-demo">
    <div class="command-filter-demo__bar">
      <button type="button" class="button button--primary button--small" @click="open = true">
        打开命令面板
      </button>
      <span class="hint">试试输入 gzt、yhg、fqfb、bbhg，或直接输入「设置」</span>
    </div>

    <p class="command-filter-demo__status">
      当前搜索：<strong>{{ search || '—' }}</strong>
      <span v-if="selected"> · 已选择：{{ selected }}</span>
    </p>

    <CommandMenu
      v-model:open="open"
      v-model:value="selected"
      :items="items"
      :filter="filter"
      placeholder="搜索命令，如 gzt / yhg / 设置..."
      @search="search = $event"
      @select="handleSelect"
    />
  </div>
</template>

<style lang="less">
.command-filter-demo {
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

  &__status {
    margin: 0;
    color: var(--w-color-text-tertiary);
    font-size: var(--w-font-size-xs, 12px);

    strong {
      color: var(--w-color-text);
      font-variant-numeric: tabular-nums;
    }
  }
}
</style>
