<script setup lang="ts">
import { ref } from 'vue'
import { AnimatedTooltip } from '@wuhu-vue-ui/animated-tooltip'
import type { AnimatedTooltipItem } from '@wuhu-vue-ui/animated-tooltip'
import type { TooltipPlacement } from '@wuhu-vue-ui/tooltip'
import DemoCard from '../components/demo-card.vue'

function makeAvatar(bg1: string, bg2: string, skin: string, hair: string, shirt: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="48" r="24" fill="${hair}"/><circle cx="60" cy="52" r="20" fill="${skin}"/><path d="M40 48c4-14 36-14 40 0-6-8-14-10-20-10s-14 2-20 10z" fill="${hair}"/><circle cx="53" cy="52" r="2.2" fill="#1e293b"/><circle cx="67" cy="52" r="2.2" fill="#1e293b"/><path d="M55 61c3 3 7 3 10 0" stroke="#9a5b4a" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M22 120c4-26 20-38 38-38s34 12 38 38z" fill="${shirt}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const teamMembers: AnimatedTooltipItem[] = [
  {
    id: 1,
    name: '林知遥',
    designation: '设计系统负责人',
    image: makeAvatar('#c7d2fe', '#818cf8', '#f8d5c2', '#1e293b', '#4338ca'),
  },
  {
    id: 2,
    name: '陈序',
    designation: '前端架构师',
    image: makeAvatar('#bae6fd', '#38bdf8', '#f3c6a8', '#0f172a', '#0369a1'),
  },
  {
    id: 3,
    name: '沈微澜',
    designation: '交互动效设计师',
    image: makeAvatar('#fbcfe8', '#f472b6', '#fce0cf', '#3b2416', '#be185d'),
  },
  {
    id: 4,
    name: '顾长风',
    designation: '图形与渲染工程师',
    image: makeAvatar('#a7f3d0', '#34d399', '#ecc0a1', '#1f2937', '#047857'),
  },
  {
    id: 5,
    name: '许南星',
    designation: '组件库维护者',
    image: makeAvatar('#fde68a', '#f59e0b', '#f6cfb8', '#292524', '#b45309'),
  },
  {
    id: 6,
    name: '周明远',
    designation: '产品体验经理',
    image: makeAvatar('#ddd6fe', '#a78bfa', '#f1c7ae', '#1e1b4b', '#6d28d9'),
  },
]

const fallbackMembers: AnimatedTooltipItem[] = [
  { id: 'a', name: '张可欣', designation: '研发效能 · 头像文字兜底' },
  {
    id: 'b',
    name: 'Alex Chen',
    designation: 'Staff Engineer',
    image: makeAvatar('#fed7aa', '#fb923c', '#f5cba7', '#27272a', '#c2410c'),
  },
  { id: 'c', name: '李清照', designation: '已离职（禁用态）', disabled: true },
]

const placements: { label: string; value: TooltipPlacement }[] = [
  { label: '顶部', value: 'top' },
  { label: '底部', value: 'bottom' },
]

const placement = ref<TooltipPlacement>('top')
const size = ref(56)
const overlap = ref(16)
const showGlow = ref(true)
const selectedMember = ref('悬浮头像左右移动感受弹簧倾斜，点击任意成员查看事件回调')

function handleSelect(item: AnimatedTooltipItem) {
  selectedMember.value = `已选中：${item.name}（${item.designation ?? '成员'}）`
}
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="基础悬浮倾斜与弹簧跟随"
      description="悬浮头像并在其上左右滑动鼠标，提示卡会基于弹簧物理实时倾斜与位移，并复用了内置 Tooltip 定位与显隐过渡。"
      wide
    >
      <div class="at-demo">
        <div class="at-demo__controls">
          <div class="at-demo__group" role="group" aria-label="提示位置">
            <button
              v-for="option in placements"
              :key="option.value"
              type="button"
              class="at-demo__pill"
              :class="{ 'is-active': placement === option.value }"
              @click="placement = option.value"
            >
              {{ option.label }}
            </button>
          </div>

          <label class="at-demo__range">
            <span>头像尺寸 {{ size }}px</span>
            <input v-model.number="size" type="range" min="40" max="76" step="4" />
          </label>

          <label class="at-demo__range">
            <span>重叠距离 {{ overlap }}px</span>
            <input v-model.number="overlap" type="range" min="0" max="28" step="2" />
          </label>

          <label class="at-demo__toggle">
            <input v-model="showGlow" type="checkbox" />
            <span>底部流光边线</span>
          </label>
        </div>

        <div class="at-demo__stage">
          <AnimatedTooltip
            :items="teamMembers"
            :placement="placement"
            :size="size"
            :overlap="overlap"
            :show-glow="showGlow"
            aria-label="核心团队成员"
            @select="handleSelect"
          />
        </div>

        <p class="at-demo__feedback" aria-live="polite">{{ selectedMember }}</p>
      </div>
    </DemoCard>

    <DemoCard
      title="自定义提示卡插槽与兜底态"
      description="支持通过 #tooltip 插槽自定义浮层内容；缺省图片自动渲染首字母兜底，disabled 项自动跳过交互。"
      wide
    >
      <div class="at-demo__stage at-demo__stage--compact">
        <AnimatedTooltip :items="fallbackMembers" aria-label="协作成员">
          <template #tooltip="{ item }">
            <div class="at-demo__custom-tip">
              <span class="at-demo__status-dot" aria-hidden="true" />
              <div>
                <div class="w-animated-tooltip__name">{{ item.name }}</div>
                <div v-if="item.designation" class="w-animated-tooltip__designation">
                  {{ item.designation }}
                </div>
              </div>
            </div>
          </template>
        </AnimatedTooltip>
      </div>
    </DemoCard>
  </div>
</template>

<style scoped>
.at-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.at-demo__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 18px;
}

.at-demo__group {
  display: inline-flex;
  gap: 6px;
}

.at-demo__pill {
  padding: 5px 12px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-full, 9999px);
  background: var(--w-color-surface, #ffffff);
  color: var(--w-color-text-secondary, #475569);
  font: inherit;
  font-size: var(--w-font-size-sm, 13px);
  cursor: pointer;
  transition:
    background-color var(--w-duration-fast, 120ms) ease,
    border-color var(--w-duration-fast, 120ms) ease,
    color var(--w-duration-fast, 120ms) ease;
}

.at-demo__pill:hover {
  background: var(--w-color-surface-hover, #f1f5f9);
  color: var(--w-color-text, #0f172a);
}

.at-demo__pill.is-active {
  border-color: var(--w-color-primary, #4f46e5);
  background: var(--w-color-primary-soft, rgba(79, 70, 229, 0.1));
  color: var(--w-color-primary, #4f46e5);
}

.at-demo__range,
.at-demo__toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--w-color-text-secondary, #475569);
  font-size: var(--w-font-size-sm, 13px);
}

.at-demo__stage {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  padding: 64px 24px 40px;
  border-radius: var(--w-radius-lg, 12px);
  background: var(--w-color-surface-subtle, #f1f5f9);
}

.at-demo__stage--compact {
  min-height: 180px;
}

.at-demo__feedback {
  margin: 0;
  color: var(--w-color-text-secondary, #475569);
  font-size: var(--w-font-size-sm, 13px);
}

.at-demo__custom-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
}

.at-demo__status-dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 9999px;
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.25);
}
</style>
