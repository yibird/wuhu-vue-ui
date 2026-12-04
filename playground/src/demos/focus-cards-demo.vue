<script setup lang="ts">
import { ref } from 'vue'
import { FocusCards } from '@wuhu-vue-ui/focus-cards'
import type { FocusCardItem } from '@wuhu-vue-ui/focus-cards'
import DemoCard from '../components/demo-card.vue'

const selected = ref('悬停或聚焦任意卡片')

const cards: FocusCardItem[] = [
  { id: 'dawn', title: '晨光山脉', src: '/image-accordion-1.svg' },
  { id: 'coast', title: '海岸浪花', src: '/image-accordion-2.svg' },
  { id: 'forest', title: '晨雾森林', src: '/image-accordion-3.svg' },
  { id: 'city', title: '黄昏城市', src: '/image-accordion-4.svg' },
  { id: 'night', title: '星空湖面', src: '/image-accordion-5.svg' },
  { id: 'ridge', title: '远山剪影', src: '/image-accordion-1.svg' },
]

function handleSelect(card: FocusCardItem) {
  selected.value = `已选择「${card.title}」`
}
</script>

<template>
  <DemoCard
    title="悬停聚焦的图片网格"
    description="悬停或键盘聚焦某张卡片时，其余卡片模糊并轻微缩小，突出当前图片。"
    wide
  >
    <div class="focus-cards-demo">
      <FocusCards :cards="cards" aria-label="风景画廊" @select="handleSelect" />
      <p class="hint">{{ selected }}</p>
    </div>
  </DemoCard>
</template>

<style lang="less">
.focus-cards-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
