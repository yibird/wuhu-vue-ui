<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button } from 'antdv-next'
import { MotionGroup } from '@wuhu-vue-ui/motion-group'
import './demo.less'

type CardStatus = 'todo' | 'doing' | 'done'

interface StatusCard {
  id: number
  title: string
  status: CardStatus
}

const labels: Record<CardStatus, string> = {
  todo: '待处理',
  doing: '进行中',
  done: '已完成',
}

const cards: StatusCard[] = [
  { id: 1, title: '需求评审', status: 'todo' },
  { id: 2, title: '视觉定稿', status: 'doing' },
  { id: 3, title: '接口联调', status: 'todo' },
  { id: 4, title: '上线检查', status: 'done' },
  { id: 5, title: '埋点验收', status: 'doing' },
]

const filter = ref<'all' | CardStatus>('all')
const options: { label: string; value: 'all' | CardStatus }[] = [
  { label: '全部', value: 'all' },
  { label: '待处理', value: 'todo' },
  { label: '进行中', value: 'doing' },
  { label: '已完成', value: 'done' },
]
const visibleCards = computed(() =>
  filter.value === 'all' ? cards : cards.filter((card) => card.status === filter.value),
)
</script>

<template>
  <div class="sortable-filters">
    <Button
      v-for="option in options"
      :key="option.value"
      :type="filter === option.value ? 'primary' : 'default'"
      @click="filter = option.value"
    >
      {{ option.label }}
    </Button>
  </div>

  <MotionGroup animation="fade" :duration="280" tag="div" class="sortable-filter-list">
    <article
      v-for="card in visibleCards"
      :key="card.id"
      class="status-card"
      :class="`status-card--${card.status}`"
    >
      <span class="status-card__dot" aria-hidden="true" />
      <div class="status-card__main">
        <strong>{{ card.title }}</strong>
        <span>{{ labels[card.status] }}</span>
      </div>
    </article>
  </MotionGroup>
</template>
