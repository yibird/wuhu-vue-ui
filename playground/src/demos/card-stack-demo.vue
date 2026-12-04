<script setup lang="ts">
import { ref } from 'vue'
import { CardStack } from '@wuhu-vue-ui/card-stack'
import type { CardStackExpose, CardStackItem } from '@wuhu-vue-ui/card-stack'
import DemoCard from '../components/demo-card.vue'

const stack = ref<CardStackExpose>()
const paused = ref(false)

const cards: CardStackItem[] = [
  {
    id: 'lin',
    name: 'Lin',
    designation: '产品设计',
    content: '“把复杂的排期压进一张卡片里，评审时所有人都能一眼看懂下一步。”',
  },
  {
    id: 'mia',
    name: 'Mia',
    designation: '前端工程师',
    content: '“组件按需引入，样式和类型都很完整，接入新项目几乎没有适配成本。”',
  },
  {
    id: 'chen',
    name: 'Chen',
    designation: '后端负责人',
    content: '“交互细节经得起推敲，键盘操作和暗色主题都是开箱即用的。”',
  },
  {
    id: 'iris',
    name: 'Iris',
    designation: '设计系统维护者',
    content: '“设计令牌集中管理，品牌换肤只需要覆盖少量变量。”',
  },
]

function togglePause() {
  if (paused.value) stack.value?.resume()
  else stack.value?.pause()
  paused.value = !paused.value
}
</script>

<template>
  <DemoCard
    title="自动轮换的评价卡片"
    description="卡片堆叠排列，每隔一段时间最后一张移到最前；悬停或聚焦时自动暂停。"
    wide
  >
    <div class="card-stack-demo">
      <div class="card-stack-demo__stage">
        <CardStack ref="stack" :items="cards" :interval="4200" aria-label="用户评价" />
      </div>

      <div class="card-stack-demo__actions">
        <button type="button" class="button button--small" @click="stack?.next()">下一张</button>
        <button type="button" class="button button--small" @click="togglePause">
          {{ paused ? '继续轮换' : '暂停轮换' }}
        </button>
        <span class="hint">悬停卡片可暂时暂停</span>
      </div>
    </div>
  </DemoCard>
</template>

<style lang="less">
.card-stack-demo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;

  &__stage {
    width: 100%;
    max-width: 420px;
    padding-top: 48px;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
}
</style>
