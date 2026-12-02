<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import {
  TextAnimate,
  type TextAnimateBy,
  type TextAnimateExpose,
  type TextAnimatePreset,
} from '@wuhu-vue-ui/text-animate'
import DemoCard from '../components/demo-card.vue'

const presets: { value: TextAnimatePreset; label: string }[] = [
  { value: 'fadeIn', label: 'fadeIn' },
  { value: 'blurIn', label: 'blurIn' },
  { value: 'blurInUp', label: 'blurInUp' },
  { value: 'blurInDown', label: 'blurInDown' },
  { value: 'slideUp', label: 'slideUp' },
  { value: 'slideDown', label: 'slideDown' },
  { value: 'slideLeft', label: 'slideLeft' },
  { value: 'slideRight', label: 'slideRight' },
  { value: 'scaleUp', label: 'scaleUp' },
  { value: 'scaleDown', label: 'scaleDown' },
]

const granularities: { value: TextAnimateBy; label: string }[] = [
  { value: 'word', label: 'by="word"' },
  { value: 'character', label: 'by="character"' },
  { value: 'line', label: 'by="line"' },
  { value: 'text', label: 'by="text"' },
]

const activePreset = shallowRef<TextAnimatePreset>('blurInUp')
const activeBy = shallowRef<TextAnimateBy>('character')
const stageRef = useTemplateRef<TextAnimateExpose>('stageRef')
const splitWordRef = useTemplateRef<TextAnimateExpose>('splitWordRef')
const splitCharRef = useTemplateRef<TextAnimateExpose>('splitCharRef')
const splitLineRef = useTemplateRef<TextAnimateExpose>('splitLineRef')
const slotRef = useTemplateRef<TextAnimateExpose>('slotRef')
const slotStatus = shallowRef<'playing' | 'complete'>('playing')

const stageText = computed(() => {
  if (activeBy.value === 'line') {
    return 'Design with rhythm and clarity.\n让每一段文字都有恰到好处的入场节奏。'
  }
  if (activeBy.value === 'word') {
    return 'Bring headlines to life with staggered motion'
  }
  if (activeBy.value === 'character') {
    return '细腻错峰的文本入场动效 · Text Animate'
  }
  return 'Whole block animates smoothly as a single unit.'
})

function replayStage() {
  stageRef.value?.replay()
}

function replaySplits() {
  splitWordRef.value?.replay()
  splitCharRef.value?.replay()
  splitLineRef.value?.replay()
}

function replaySlotDemo() {
  slotRef.value?.replay()
}
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="10 套预设动效与拆分粒度"
      description="切换 animation 预设与 by 粒度，或点击重播按钮观察入场节奏。"
      wide
    >
      <div class="ta-demo__toolbar">
        <div class="ta-demo__pills" role="group" aria-label="动画预设">
          <button
            v-for="item in presets"
            :key="item.value"
            type="button"
            class="ta-demo__pill"
            :class="{ 'is-active': activePreset === item.value }"
            @click="activePreset = item.value"
          >
            {{ item.label }}
          </button>
        </div>

        <div class="ta-demo__row">
          <div class="ta-demo__pills" role="group" aria-label="拆分粒度">
            <button
              v-for="item in granularities"
              :key="item.value"
              type="button"
              class="ta-demo__pill"
              :class="{ 'is-active': activeBy === item.value }"
              @click="activeBy = item.value"
            >
              {{ item.label }}
            </button>
          </div>
          <button type="button" class="ta-demo__replay" @click="replayStage">重播动画</button>
        </div>
      </div>

      <div class="ta-demo__stage">
        <TextAnimate
          ref="stageRef"
          as="h3"
          class="ta-demo__headline"
          :text="stageText"
          :animation="activePreset"
          :by="activeBy"
          :duration="0.6"
          :start-on-view="false"
        />
        <p class="ta-demo__meta">
          animation="{{ activePreset }}" · by="{{ activeBy }}" · duration=0.6s
        </p>
      </div>
    </DemoCard>

    <DemoCard
      title="按词、按字与按行拆分"
      description="英文推荐 by='word'，中文或 Emoji 推荐 by='character'，多行段落支持 by='line'。"
    >
      <div class="ta-demo__stack">
        <div class="ta-demo__sample">
          <span class="ta-demo__tag">word</span>
          <TextAnimate
            ref="splitWordRef"
            animation="slideUp"
            by="word"
            :duration="0.45"
            :start-on-view="false"
            class="ta-demo__sample-text"
          >
            Ship polished interfaces faster
          </TextAnimate>
        </div>

        <div class="ta-demo__sample">
          <span class="ta-demo__tag">character</span>
          <TextAnimate
            ref="splitCharRef"
            animation="blurInUp"
            by="character"
            :duration="0.55"
            :start-on-view="false"
            class="ta-demo__sample-text"
          >
            逐字浮现，支持中文与 Emoji ✨
          </TextAnimate>
        </div>

        <div class="ta-demo__sample">
          <span class="ta-demo__tag">line</span>
          <TextAnimate
            ref="splitLineRef"
            animation="slideRight"
            by="line"
            :duration="0.5"
            :start-on-view="false"
            class="ta-demo__sample-text"
          >
            第一行：基于纯 CSS 关键帧与错峰延迟
            <br />
            第二行：零额外动画依赖，尊重减少动态偏好
          </TextAnimate>
        </div>

        <div class="ta-demo__actions">
          <button type="button" class="ta-demo__replay" @click="replaySplits">全部重播</button>
        </div>
      </div>
    </DemoCard>

    <DemoCard
      title="视口触发（startOnView / once）"
      description="向下滚动下方区域：默认离开再进入会重复触发，开启 once 后仅播放一次。"
    >
      <div class="ta-demo__scroller" tabindex="0" aria-label="滚动预览容器">
        <div class="ta-demo__spacer">向下滚动查看视口触发效果 ↓</div>
        <div class="ta-demo__reveal-card">
          <span class="ta-demo__tag">once=false（重复触发）</span>
          <TextAnimate
            animation="blurInUp"
            by="word"
            :duration="0.5"
            :start-on-view="true"
            :once="false"
            class="ta-demo__reveal-text"
          >
            Replays every time it enters view
          </TextAnimate>
        </div>
        <div class="ta-demo__reveal-card">
          <span class="ta-demo__tag">once=true（仅一次）</span>
          <TextAnimate
            animation="scaleUp"
            by="character"
            :duration="0.5"
            :start-on-view="true"
            :once="true"
            class="ta-demo__reveal-text"
          >
            只会在首次进入视口时播放一次
          </TextAnimate>
        </div>
      </div>
    </DemoCard>

    <DemoCard
      title="显式错峰、片段插槽与生命周期事件"
      description="通过 stagger 与 #segment 作用域插槽定制片段样式，并监听 start / complete 事件。"
      wide
    >
      <div class="ta-demo__slot-box">
        <TextAnimate
          ref="slotRef"
          as="div"
          animation="scaleUp"
          by="word"
          :delay="0.1"
          :duration="0.35"
          :stagger="0.06"
          :start-on-view="false"
          class="ta-demo__slot-title"
          @start="slotStatus = 'playing'"
          @complete="slotStatus = 'complete'"
        >
          Wuhu Vue UI makes motion effortless
          <template #segment="{ segment, index }">
            <span :class="{ 'ta-demo__accent': index === 0 || index === 4 }">{{ segment }}</span>
          </template>
        </TextAnimate>

        <div class="ta-demo__slot-footer">
          <span class="ta-demo__status" :data-state="slotStatus">
            状态：{{ slotStatus === 'complete' ? 'complete（动画完成）' : 'playing（播放中）' }}
          </span>
          <button type="button" class="ta-demo__replay" @click="replaySlotDemo">重播</button>
        </div>
      </div>
    </DemoCard>
  </div>
</template>

<style scoped>
.ta-demo__toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
}

.ta-demo__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ta-demo__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ta-demo__pill,
.ta-demo__replay {
  height: 30px;
  padding: 0 11px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-sm, 6px);
  background: var(--w-color-surface, #ffffff);
  color: var(--w-color-text-secondary, #475569);
  font-family: var(--w-font-family-mono, monospace);
  font-size: var(--w-font-size-xs, 12px);
  cursor: pointer;
  transition:
    background-color var(--w-duration-fast, 120ms) ease,
    border-color var(--w-duration-fast, 120ms) ease,
    color var(--w-duration-fast, 120ms) ease;
}

.ta-demo__pill:hover,
.ta-demo__replay:hover {
  background: var(--w-color-surface-hover, #f1f5f9);
  color: var(--w-color-text, #0f172a);
}

.ta-demo__pill:focus-visible,
.ta-demo__replay:focus-visible,
.ta-demo__scroller:focus-visible {
  outline: 2px solid var(--w-color-primary, #4f46e5);
  outline-offset: 2px;
}

.ta-demo__pill.is-active {
  border-color: var(--w-color-primary, #4f46e5);
  background: var(--w-color-primary-soft, rgba(79, 70, 229, 0.1));
  color: var(--w-color-primary, #4f46e5);
  font-weight: var(--w-font-weight-semibold, 600);
}

.ta-demo__replay {
  font-family: var(--w-font-family, inherit);
  font-weight: var(--w-font-weight-medium, 500);
  color: var(--w-color-text, #0f172a);
}

.ta-demo__stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 168px;
  padding: 28px 24px;
  border: 1px solid var(--w-color-border-subtle, #eef2f7);
  border-radius: var(--w-radius-lg, 12px);
  background:
    radial-gradient(
      420px 180px at 50% 0%,
      var(--w-color-primary-soft, rgba(79, 70, 229, 0.08)),
      transparent 70%
    ),
    var(--w-color-surface-subtle, #f8fafc);
  text-align: center;
}

.ta-demo__headline {
  margin: 0;
  color: var(--w-color-text, #0f172a);
  font-size: clamp(22px, 2.8vw, 32px);
  font-weight: var(--w-font-weight-bold, 700);
  letter-spacing: -0.025em;
  line-height: 1.35;
}

.ta-demo__meta {
  margin: 0;
  color: var(--w-color-text-tertiary, #64748b);
  font-family: var(--w-font-family-mono, monospace);
  font-size: var(--w-font-size-2xs, 11px);
}

.ta-demo__stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ta-demo__sample {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-md, 8px);
  background: var(--w-color-surface-subtle, #f8fafc);
}

.ta-demo__tag {
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: var(--w-radius-full, 9999px);
  background: var(--w-color-primary-soft, rgba(79, 70, 229, 0.1));
  color: var(--w-color-primary, #4f46e5);
  font-family: var(--w-font-family-mono, monospace);
  font-size: var(--w-font-size-2xs, 11px);
  font-weight: var(--w-font-weight-medium, 500);
}

.ta-demo__sample-text {
  margin: 0;
  color: var(--w-color-text, #0f172a);
  font-size: var(--w-font-size-md, 15px);
  font-weight: var(--w-font-weight-medium, 500);
  line-height: 1.6;
}

.ta-demo__actions {
  display: flex;
  justify-content: flex-end;
}

.ta-demo__scroller {
  height: 268px;
  overflow-y: auto;
  padding: 12px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-md, 8px);
  background: var(--w-color-surface-subtle, #f8fafc);
}

.ta-demo__spacer {
  display: grid;
  place-items: center;
  height: 210px;
  border: 1px dashed var(--w-color-border-strong, #cbd5e1);
  border-radius: var(--w-radius-sm, 6px);
  color: var(--w-color-text-tertiary, #64748b);
  font-size: var(--w-font-size-xs, 12px);
}

.ta-demo__reveal-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 24px;
  padding: 16px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-md, 8px);
  background: var(--w-color-surface-elevated, #ffffff);
}

.ta-demo__reveal-text {
  margin: 0;
  color: var(--w-color-text, #0f172a);
  font-size: var(--w-font-size-lg, 18px);
  font-weight: var(--w-font-weight-semibold, 600);
  line-height: 1.4;
}

.ta-demo__slot-box {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-lg, 12px);
  background: var(--w-color-surface-subtle, #f8fafc);
}

.ta-demo__slot-title {
  color: var(--w-color-text, #0f172a);
  font-size: clamp(20px, 2.4vw, 28px);
  font-weight: var(--w-font-weight-bold, 700);
  line-height: 1.35;
}

.ta-demo__accent {
  color: var(--w-color-primary, #4f46e5);
}

.ta-demo__slot-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ta-demo__status {
  color: var(--w-color-text-secondary, #475569);
  font-size: var(--w-font-size-xs, 12px);
}

.ta-demo__status[data-state='complete'] {
  color: var(--w-color-success, #047857);
}
</style>
