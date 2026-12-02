<script setup lang="ts">
import { ref } from 'vue'
import { ImageAccordion } from '@wuhu-vue-ui/image-accordion'
import type { ImageAccordionItem } from '@wuhu-vue-ui/image-accordion'
import DemoCard from '../components/demo-card.vue'

const images: ImageAccordionItem[] = [
  { src: '/image-accordion-1.svg', alt: '晨光中的山脉' },
  { src: '/image-accordion-2.svg', alt: '海边的浪花' },
  { src: '/image-accordion-3.svg', alt: '晨雾中的森林' },
  { src: '/image-accordion-4.svg', alt: '黄昏的城市天际线' },
  { src: '/image-accordion-5.svg', alt: '星空下的湖面' },
]

const open = ref(50)
const reach = ref(35)
const bounce = ref(10)
const gap = ref(8)
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="悬停展开的图片手风琴"
      description="指针悬停或键盘聚焦时面板展开，邻近面板按距离渐变让位。"
      wide
    >
      <div class="image-accordion-demo">
        <ImageAccordion :items="images" aria-label="风景画廊" />
        <p class="hint">悬停任意面板查看展开效果；Tab 聚焦后可用方向键切换。</p>
      </div>
    </DemoCard>

    <DemoCard
      title="调节展开、扩散与回弹"
      description="open 控制展开宽度，reach 控制波及范围，bounce 控制回弹，gap 同时决定间距与圆角。"
    >
      <div class="image-accordion-demo">
        <div class="image-accordion-demo__controls">
          <label class="image-accordion-demo__control">
            <span
              >展开 open <strong>{{ open }}</strong></span
            >
            <input v-model.number="open" type="range" min="0" max="100" step="1" />
          </label>
          <label class="image-accordion-demo__control">
            <span
              >扩散 reach <strong>{{ reach }}</strong></span
            >
            <input v-model.number="reach" type="range" min="0" max="100" step="1" />
          </label>
          <label class="image-accordion-demo__control">
            <span
              >回弹 bounce <strong>{{ bounce }}</strong></span
            >
            <input v-model.number="bounce" type="range" min="0" max="100" step="1" />
          </label>
          <label class="image-accordion-demo__control">
            <span
              >间距 gap <strong>{{ gap }}</strong></span
            >
            <input v-model.number="gap" type="range" min="0" max="20" step="1" />
          </label>
        </div>

        <ImageAccordion
          :items="images"
          :open="open"
          :reach="reach"
          :bounce="bounce"
          :gap="gap"
          height="240"
          aria-label="可调节的风景画廊"
        />
      </div>
    </DemoCard>
  </div>
</template>

<style lang="less">
.image-accordion-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 10px 16px;
  }

  &__control {
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: var(--w-color-text-secondary);
    font-size: var(--w-font-size-xs, 12px);

    strong {
      color: var(--w-color-text);
      font-variant-numeric: tabular-nums;
    }

    input[type='range'] {
      width: 100%;
      accent-color: var(--w-color-primary, #4f46e5);
    }
  }
}
</style>
