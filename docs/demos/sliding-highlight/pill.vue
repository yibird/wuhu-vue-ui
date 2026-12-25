<script setup lang="ts">
import { SlidingHighlight } from '@wuhu-vue-ui/sliding-highlight'
import './demo.less'

const cards = [
  { label: 'Design', desc: '设计令牌与主题' },
  { label: 'Develop', desc: 'Vue 3 组件开发' },
  { label: 'Deliver', desc: '构建与发布' },
]
</script>

<template>
  <SlidingHighlight class="sliding-cards" :inset="0" :classes="{ pill: 'sliding-cards__pill' }">
    <button v-for="card in cards" :key="card.label" type="button" class="sliding-card">
      <strong>{{ card.label }}</strong>
      <span>{{ card.desc }}</span>
    </button>
  </SlidingHighlight>
</template>
