<script setup lang="ts">
import { ref } from 'vue'
import {
  TypingAnimation,
  type TypingAnimationCursorStyle,
  type TypingAnimationExpose,
  type TypingAnimationPhase,
} from '@wuhu-vue-ui/typing-animation'
import DemoCard from '../components/demo-card.vue'

const basicRef = ref<TypingAnimationExpose | null>(null)
const basicPhase = ref<TypingAnimationPhase>('idle')
const basicPaused = ref(false)

const heroWords = ['复杂业务组件库', '按需引入独立包', '设计令牌亮暗适配', '完整 TypeScript 类型']
const activeWordIndex = ref(0)

const cursorStyles: { label: string; value: TypingAnimationCursorStyle; desc: string }[] = [
  { label: 'line', value: 'line', desc: '经典竖线光标' },
  { label: 'block', value: 'block', desc: '终端实心块光标' },
  { label: 'underscore', value: 'underscore', desc: '下划线光标' },
]
const selectedCursor = ref<TypingAnimationCursorStyle>('line')
const blinkCursor = ref(true)
const showCursor = ref(true)

const speedPreset = ref<'fast' | 'normal' | 'slow'>('normal')
const speedConfig = {
  fast: { label: '快速', typeSpeed: 45, deleteSpeed: 24, pauseDelay: 800 },
  normal: { label: '标准', typeSpeed: 90, deleteSpeed: 45, pauseDelay: 1200 },
  slow: { label: '舒缓', typeSpeed: 150, deleteSpeed: 75, pauseDelay: 1600 },
} as const

const terminalCommands = [
  'pnpm add @wuhu-vue-ui/typing-animation',
  'pnpm test packages/typing-animation',
  'pnpm build && pnpm docs:build',
]

function toggleBasicPause() {
  if (!basicRef.value) return
  if (basicPaused.value) {
    basicRef.value.resume()
    basicPaused.value = false
  } else {
    basicRef.value.pause()
    basicPaused.value = true
  }
}

function replayBasic() {
  basicPaused.value = false
  basicRef.value?.restart()
}
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="基础打字效果与播放控制"
      description="支持 text / 默认插槽文本输入，并通过实例方法暂停、继续或重播动画。"
      wide
    >
      <div class="typing-demo__stage">
        <span class="typing-demo__badge">phase: {{ basicPhase }}</span>
        <TypingAnimation
          ref="basicRef"
          as="h2"
          class="typing-demo__headline"
          text="Typing Animation · 逐字呈现节奏感"
          :duration="85"
          :start-on-view="false"
          @phase-change="(phase) => (basicPhase = phase)"
        />
      </div>
      <div class="typing-demo__actions">
        <button type="button" class="button button--small" @click="replayBasic">重播动画</button>
        <button type="button" class="button button--ghost button--small" @click="toggleBasicPause">
          {{ basicPaused ? '继续' : '暂停' }}
        </button>
      </div>
    </DemoCard>

    <DemoCard
      title="多词循环切换"
      description="传入 words 与 loop 后自动完成打字、停顿、回删与下一词切换。"
      wide
    >
      <div class="typing-demo__hero">
        <p class="typing-demo__hero-line">
          <span>Wuhu Vue UI — </span>
          <TypingAnimation
            class="typing-demo__accent"
            :words="heroWords"
            :type-speed="80"
            :delete-speed="40"
            :pause-delay="1400"
            :start-on-view="false"
            loop
            @word-change="({ index }) => (activeWordIndex = index)"
          />
        </p>
        <div class="typing-demo__dots" aria-hidden="true">
          <span
            v-for="(word, index) in heroWords"
            :key="word"
            class="typing-demo__dot"
            :class="{ 'is-active': index === activeWordIndex }"
          />
        </div>
      </div>
    </DemoCard>

    <DemoCard
      title="光标样式与闪烁控制"
      description="内置 line、block、underscore 三种编辑器风格光标，也可开关闪烁或隐藏光标。"
    >
      <div class="typing-demo__controls">
        <button
          v-for="item in cursorStyles"
          :key="item.value"
          type="button"
          class="button button--small"
          :class="{ 'button--ghost': selectedCursor !== item.value }"
          @click="selectedCursor = item.value"
        >
          {{ item.label }}
        </button>
        <button
          type="button"
          class="button button--ghost button--small"
          @click="blinkCursor = !blinkCursor"
        >
          闪烁：{{ blinkCursor ? '开' : '关' }}
        </button>
        <button
          type="button"
          class="button button--ghost button--small"
          @click="showCursor = !showCursor"
        >
          光标：{{ showCursor ? '显示' : '隐藏' }}
        </button>
      </div>
      <div class="typing-demo__cursor-box">
        <TypingAnimation
          :key="`${selectedCursor}-${blinkCursor}-${showCursor}`"
          class="typing-demo__cursor-preview"
          :words="['Design.', 'Develop.', 'Deploy.']"
          :cursor-style="selectedCursor"
          :blink-cursor="blinkCursor"
          :show-cursor="showCursor"
          :type-speed="90"
          :delete-speed="45"
          :pause-delay="1100"
          :start-on-view="false"
          loop
        />
      </div>
      <p class="hint">
        当前光标：{{ cursorStyles.find((item) => item.value === selectedCursor)?.desc }}
      </p>
    </DemoCard>

    <DemoCard
      title="终端风格与速度预设"
      description="通过 typeSpeed、deleteSpeed、pauseDelay 与 CSS 变量自由调节打字节奏和光标配色。"
    >
      <div class="typing-demo__controls">
        <button
          v-for="(preset, key) in speedConfig"
          :key="key"
          type="button"
          class="button button--small"
          :class="{ 'button--ghost': speedPreset !== key }"
          @click="speedPreset = key"
        >
          {{ preset.label }}
        </button>
      </div>
      <div class="typing-demo__terminal">
        <div class="typing-demo__terminal-bar" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div class="typing-demo__terminal-body">
          <span class="typing-demo__prompt" aria-hidden="true">$</span>
          <TypingAnimation
            class="typing-demo__code"
            :words="terminalCommands"
            cursor-style="block"
            :type-speed="speedConfig[speedPreset].typeSpeed"
            :delete-speed="speedConfig[speedPreset].deleteSpeed"
            :pause-delay="speedConfig[speedPreset].pauseDelay"
            :start-on-view="false"
            loop
          />
        </div>
      </div>
      <p class="hint">
        typeSpeed {{ speedConfig[speedPreset].typeSpeed }}ms · deleteSpeed
        {{ speedConfig[speedPreset].deleteSpeed }}ms
      </p>
    </DemoCard>
  </div>
</template>

<style scoped>
.typing-demo__stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 156px;
  padding: 28px 24px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-lg, 12px);
  background:
    radial-gradient(
      420px 180px at 50% 0%,
      var(--w-color-primary-soft, rgba(79, 70, 229, 0.1)),
      transparent 70%
    ),
    var(--w-color-surface-subtle, #f1f5f9);
  text-align: center;
}

.typing-demo__badge {
  padding: 2px 10px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-full, 9999px);
  background: var(--w-color-surface-elevated, #ffffff);
  color: var(--w-color-text-secondary, #475569);
  font-family: var(--w-font-family-mono, monospace);
  font-size: var(--w-font-size-2xs, 11px);
}

.typing-demo__headline {
  margin: 0;
  color: var(--w-color-text, #0f172a);
  font-size: clamp(22px, 3vw, 34px);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.3;
  --w-typing-animation-cursor-color: var(--w-color-primary, #4f46e5);
}

.typing-demo__actions,
.typing-demo__controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.typing-demo__controls {
  margin-top: 0;
  margin-bottom: 12px;
}

.typing-demo__hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 132px;
  padding: 24px;
  border-radius: var(--w-radius-lg, 12px);
  background: var(--w-color-surface-subtle, #f1f5f9);
  text-align: center;
}

.typing-demo__hero-line {
  margin: 0;
  color: var(--w-color-text, #0f172a);
  font-size: clamp(20px, 2.6vw, 28px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.4;
}

.typing-demo__accent {
  color: var(--w-color-primary, #4f46e5);
}

.typing-demo__dots {
  display: flex;
  gap: 6px;
}

.typing-demo__dot {
  width: 6px;
  height: 6px;
  border-radius: var(--w-radius-full, 9999px);
  background: var(--w-color-border-strong, #cbd5e1);
  transition:
    width var(--w-duration-normal, 220ms) var(--w-easing-standard, ease),
    background-color var(--w-duration-normal, 220ms) var(--w-easing-standard, ease);
}

.typing-demo__dot.is-active {
  width: 20px;
  background: var(--w-color-primary, #4f46e5);
}

.typing-demo__cursor-box {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 108px;
  padding: 20px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-md, 8px);
  background: var(--w-color-surface-subtle, #f1f5f9);
}

.typing-demo__cursor-preview {
  color: var(--w-color-text, #0f172a);
  font-size: clamp(24px, 3vw, 32px);
  font-weight: 700;
  letter-spacing: -0.03em;
  --w-typing-animation-cursor-color: var(--w-color-primary, #4f46e5);
}

.typing-demo__terminal {
  overflow: hidden;
  border: 1px solid #1e293b;
  border-radius: var(--w-radius-md, 8px);
  background: #0f172a;
  color: #e2e8f0;
}

.typing-demo__terminal-bar {
  display: flex;
  gap: 6px;
  padding: 10px 14px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  background: #111c33;
}

.typing-demo__terminal-bar span {
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  background: #334155;
}

.typing-demo__terminal-bar span:nth-child(1) {
  background: #f87171;
}

.typing-demo__terminal-bar span:nth-child(2) {
  background: #fbbf24;
}

.typing-demo__terminal-bar span:nth-child(3) {
  background: #34d399;
}

.typing-demo__terminal-body {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-height: 68px;
  padding: 18px 16px;
  font-family: var(--w-font-family-mono, monospace);
  font-size: var(--w-font-size-sm, 13px);
  line-height: 1.6;
}

.typing-demo__prompt {
  color: #34d399;
  font-weight: 600;
  user-select: none;
}

.typing-demo__code {
  color: #f8fafc;
  --w-typing-animation-cursor-color: #38bdf8;
}
</style>
