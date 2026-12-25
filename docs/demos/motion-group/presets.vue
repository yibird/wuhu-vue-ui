<script setup lang="ts">
import { ref } from 'vue'
import { Button, Segmented } from 'antdv-next'
import { MotionGroup } from '@wuhu-vue-ui/motion-group'
import type { MotionGroupAnimation } from '@wuhu-vue-ui/motion-group'
import './demo.less'

type CardStatus = 'todo' | 'doing' | 'done'

interface StatusCard {
  id: number
  title: string
  owner: string
  status: CardStatus
}

const labels: Record<CardStatus, string> = {
  todo: '待处理',
  doing: '进行中',
  done: '已完成',
}

const weight: Record<CardStatus, number> = { doing: 0, todo: 1, done: 2 }
const animations: MotionGroupAnimation[] = [
  'fade',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'flip',
  'bounce',
]
const animation = ref<MotionGroupAnimation>('fade')
const cards = ref<StatusCard[]>([
  { id: 1, title: '需求评审', owner: 'Lin', status: 'todo' },
  { id: 2, title: '视觉定稿', owner: 'Mia', status: 'doing' },
  { id: 3, title: '接口联调', owner: 'Chen', status: 'todo' },
  { id: 4, title: '上线检查', owner: 'Iris', status: 'done' },
  { id: 5, title: '埋点验收', owner: 'Rui', status: 'doing' },
])

function reorder() {
  cards.value = [...cards.value].sort((a, b) => weight[a.status] - weight[b.status] || a.id - b.id)
}

function advance(card: StatusCard) {
  card.status = card.status === 'todo' ? 'doing' : card.status === 'doing' ? 'done' : 'todo'
  reorder()
}

let nextId = 6

function addCard() {
  cards.value = [
    ...cards.value,
    {
      id: nextId,
      title: `新增任务 ${nextId - 5}`,
      owner: '陈默',
      status: 'todo',
    },
  ]
  nextId += 1
}

function removeCard() {
  cards.value = cards.value.slice(0, -1)
}
</script>

<template>
  <div class="sortable-demo">
    <div class="sortable-demo__controls">
      <Segmented v-model:value="animation" :options="animations" />
      <div class="sortable-demo__actions">
        <Button @click="addCard">添加任务</Button>
        <Button @click="removeCard">移除一项</Button>
        <Button @click="reorder">按状态排序</Button>
      </div>
    </div>

    <MotionGroup
      :key="animation"
      :animation="animation"
      :duration="320"
      appear
      tag="div"
      class="sortable-demo__list"
    >
      <article
        v-for="card in cards"
        :key="card.id"
        class="status-card"
        :class="`status-card--${card.status}`"
      >
        <span class="status-card__dot" aria-hidden="true" />
        <div class="status-card__main">
          <strong>{{ card.title }}</strong>
          <span>{{ card.owner }} · {{ labels[card.status] }}</span>
        </div>
        <Button @click="advance(card)">推进状态</Button>
      </article>
    </MotionGroup>
  </div>
</template>
