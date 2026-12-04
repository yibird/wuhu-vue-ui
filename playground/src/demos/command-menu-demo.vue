<script setup lang="ts">
import { ref } from 'vue'
import { CommandMenu } from '@wuhu-vue-ui/command-menu'
import type {
  CommandMenuCloseReason,
  CommandMenuExpose,
  CommandMenuItem,
  CommandMenuKey,
} from '@wuhu-vue-ui/command-menu'
import DemoCard from '../components/demo-card.vue'

const open = ref(false)
const selected = ref<CommandMenuKey>()
const feedback = ref('点击按钮打开，悬停或用方向键感受 SlidingHighlight 滑动高亮')

const customOpen = ref(false)
const customMenu = ref<CommandMenuExpose>()
const customLog = ref<string[]>([])

const items: CommandMenuItem[] = [
  {
    key: 'dashboard',
    label: '工作台',
    description: '查看今日概览与关键指标',
    group: '最近访问',
    keywords: ['首页', 'home', 'gzt'],
    shortcut: 'G D',
  },
  {
    key: 'users',
    label: '用户管理',
    description: '搜索、编辑与停用用户',
    group: '最近访问',
    keywords: ['账户', 'members'],
    shortcut: 'G U',
  },
  {
    key: 'release',
    label: '发起发布',
    description: '创建版本并通知相关负责人',
    group: '操作',
    keywords: ['发布', 'deploy'],
    shortcut: 'N R',
  },
  {
    key: 'settings',
    label: '系统设置',
    description: '主题、通知与安全策略',
    group: '设置',
    shortcut: 'G S',
  },
  {
    key: 'billing',
    label: '账单与订阅',
    description: '查看发票并管理套餐',
    group: '设置',
    shortcut: 'G B',
  },
  {
    key: 'legacy',
    label: '旧版控制台',
    description: '已停用，仅保留记录',
    group: '设置',
    disabled: true,
  },
]

const virtualOpen = ref(false)
const virtualSelected = ref<CommandMenuKey>()
const virtualItems: CommandMenuItem[] = Array.from({ length: 600 }, (_, index) => ({
  key: `virtual-${index}`,
  label: `命令 ${String(index + 1).padStart(3, '0')}`,
  description: index % 5 === 0 ? `第 ${index + 1} 条命令` : undefined,
  group: `第 ${Math.floor(index / 100) + 1} 组`,
}))

function handleSelect(item: CommandMenuItem) {
  feedback.value = `已执行「${item.label}」（${String(item.key)}）`
}

function handleCustomSelect(item: CommandMenuItem) {
  customLog.value = [`select · ${item.label}`, ...customLog.value].slice(0, 4)
}

function handleCustomClose(reason: CommandMenuCloseReason) {
  customLog.value = [`close · ${reason}`, ...customLog.value].slice(0, 4)
}
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="模态命令面板（SlidingHighlight）"
      description="通过 v-model:open 控制显示与隐藏，内置 backdrop 关闭、焦点循环与恢复、body 滚动锁，列表项接入 SlidingHighlight 滑动高亮。"
      wide
    >
      <div class="command-demo-bar">
        <button type="button" class="button button--primary button--small" @click="open = true">
          打开命令面板
        </button>
        <span class="hint">{{ feedback }}</span>
      </div>

      <CommandMenu
        v-model:open="open"
        v-model:value="selected"
        :items="items"
        placeholder="搜索页面、操作或关键词..."
        @select="handleSelect"
      />
    </DemoCard>

    <DemoCard
      title="自定义插槽与受控开关"
      description="使用 #header / #item / #footer 定制面板结构，通过实例方法控制开关并记录关闭原因。"
      wide
    >
      <div class="command-demo-bar">
        <button type="button" class="button button--small" @click="customMenu?.open()">
          打开自定义面板
        </button>
        <div class="event-log">
          <span v-if="customLog.length === 0" class="hint">操作事件将显示在这里</span>
          <span v-for="entry in customLog" :key="entry" class="event-chip">{{ entry }}</span>
        </div>
      </div>

      <CommandMenu
        ref="customMenu"
        v-model:open="customOpen"
        :items="items"
        :width="540"
        @select="handleCustomSelect"
        @close="handleCustomClose"
      >
        <template #header="{ close }">
          <span style="font-weight: 600">工作区快捷命令</span>
          <button type="button" class="button button--ghost button--small" @click="close">
            关闭
          </button>
        </template>

        <template #footer>
          <span>Enter 执行 · ↑ ↓ 滑动切换 · Esc 退出</span>
        </template>
      </CommandMenu>
    </DemoCard>

    <DemoCard
      title="虚拟化长列表"
      description="开启 virtual 后，600 条命令只渲染可视窗口内的行；筛选、悬停与键盘导航保持可用。"
      wide
    >
      <div class="command-demo-bar">
        <button
          type="button"
          class="button button--primary button--small"
          @click="virtualOpen = true"
        >
          打开 600 条命令
        </button>
        <span class="hint">滚动列表观察真实渲染行数，输入关键词可快速过滤</span>
      </div>

      <CommandMenu
        v-model:open="virtualOpen"
        v-model:value="virtualSelected"
        :items="virtualItems"
        virtual
        placeholder="搜索 600 条命令..."
        @select="handleSelect"
      />
    </DemoCard>
  </div>
</template>

<style lang="less">
.command-demo-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
</style>
