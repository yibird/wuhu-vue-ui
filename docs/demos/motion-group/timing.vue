<script setup lang="ts">
import { ref } from 'vue'
import { Button, Select, Slider, Switch } from 'antdv-next'
import { MotionGroup } from '@wuhu-vue-ui/motion-group'
import type { MotionGroupAnimation } from '@wuhu-vue-ui/motion-group'
import './demo.less'

interface Task {
  id: number
  title: string
  owner: string
}

const animations: MotionGroupAnimation[] = [
  'fade',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'flip',
  'bounce',
]

const animationOptions = animations.map((preset) => ({ label: preset, value: preset }))
const animation = ref<MotionGroupAnimation>('fade')
const duration = ref(320)
const moveDuration = ref(180)
const disabled = ref(false)
const tasks = ref<Task[]>([
  { id: 1, title: '需求评审', owner: 'Lin' },
  { id: 2, title: '视觉定稿', owner: 'Mia' },
  { id: 3, title: '接口联调', owner: 'Chen' },
  { id: 4, title: '上线检查', owner: 'Iris' },
])

function shuffle() {
  const next = [...tasks.value]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1))
    const current = next[index]!
    next[index] = next[target]!
    next[target] = current
  }
  tasks.value = next
}
</script>

<template>
  <div class="sortable-timing">
    <div class="sortable-timing__stage">
      <MotionGroup
        :animation="animation"
        :duration="duration"
        :move-duration="moveDuration"
        :disabled="disabled"
        tag="div"
        class="sortable-filter-list"
      >
        <article v-for="task in tasks" :key="task.id" class="status-card status-card--doing">
          <span class="status-card__dot" aria-hidden="true" />
          <div class="status-card__main">
            <strong>{{ task.title }}</strong>
            <span>{{ task.owner }} · 进行中</span>
          </div>
        </article>
      </MotionGroup>
    </div>

    <aside class="sortable-timing__controls">
      <label class="demo-control demo-control--column">
        <span>动画预设</span>
        <Select v-model:value="animation" :options="animationOptions" />
      </label>

      <label class="demo-control demo-control--column">
        <span>进入 / 离开 · {{ duration }}ms</span>
        <Slider v-model:value="duration" :min="0" :max="800" :step="20" />
      </label>

      <label class="demo-control demo-control--column">
        <span>位移动画 · {{ moveDuration }}ms</span>
        <Slider v-model:value="moveDuration" :min="0" :max="800" :step="20" />
      </label>

      <label class="sortable-timing__switch">
        <Switch v-model:checked="disabled" />
        <span>关闭全部动画（disabled）</span>
      </label>

      <Button type="primary" block @click="shuffle">打乱顺序</Button>
    </aside>
  </div>
</template>
