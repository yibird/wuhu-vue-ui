<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { MotionGroup } from '@wuhu-vue-ui/motion-group'
import './demo.less'

interface Step {
  id: number
  label: string
}

const steps = ref<Step[]>([
  { id: 1, label: '收集需求' },
  { id: 2, label: '方案设计' },
  { id: 3, label: '开发实现' },
  { id: 4, label: '测试验收' },
  { id: 5, label: '上线发布' },
])

function shuffle() {
  const next = [...steps.value]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1))
    const current = next[index]!
    next[index] = next[target]!
    next[target] = current
  }
  steps.value = next
}
</script>

<template>
  <div class="sortable-demo">
    <div class="sortable-demo__controls">
      <span class="hint">direction="horizontal" · animation="slide-left"</span>
      <Button @click="shuffle">打乱顺序</Button>
    </div>

    <MotionGroup
      animation="slide-left"
      direction="horizontal"
      :duration="280"
      :move-duration="320"
      tag="div"
      class="sortable-horizontal"
    >
      <div v-for="(step, index) in steps" :key="step.id" class="sortable-chip">
        <span class="sortable-chip__index">{{ index + 1 }}</span>
        {{ step.label }}
      </div>
    </MotionGroup>
  </div>
</template>
