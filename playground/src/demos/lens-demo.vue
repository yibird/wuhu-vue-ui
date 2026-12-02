<script setup lang="ts">
import { ref } from 'vue'
import { Lens, type LensPosition } from '@wuhu-vue-ui/lens'
import DemoCard from '../components/demo-card.vue'

const zoomFactor = ref(2)
const lensSize = ref(168)
const showRing = ref(true)
const pointerPos = ref<LensPosition>({ x: 0, y: 0 })
const isHovering = ref(false)

const staticPresets: { label: string; pos: LensPosition }[] = [
  { label: '左上构图', pos: { x: 110, y: 88 } },
  { label: '中心主景', pos: { x: 220, y: 120 } },
  { label: '右侧细节', pos: { x: 330, y: 148 } },
]
const activePreset = ref(1)
const staticPosition = ref<LensPosition>({ ...staticPresets[1]!.pos })

function selectPreset(index: number) {
  activePreset.value = index
  staticPosition.value = { ...staticPresets[index]!.pos }
}

function handleMove(pos: LensPosition) {
  pointerPos.value = pos
}
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="悬浮跟随放大镜"
      description="移动指针实时查看局部细节；也支持聚焦后按 Enter 开启、方向键微调、Esc 关闭。"
      wide
    >
      <div class="lens-demo__toolbar">
        <label class="lens-demo__control">
          <span>放大倍率</span>
          <input v-model.number="zoomFactor" type="range" min="1.2" max="3" step="0.1" />
          <strong>{{ zoomFactor.toFixed(1) }}×</strong>
        </label>

        <label class="lens-demo__control">
          <span>镜面直径</span>
          <input v-model.number="lensSize" type="range" min="110" max="240" step="10" />
          <strong>{{ lensSize }}px</strong>
        </label>

        <label class="lens-demo__checkbox">
          <input v-model="showRing" type="checkbox" />
          <span>光学镜框</span>
        </label>
      </div>

      <Lens
        v-model:hovering="isHovering"
        :zoom-factor="zoomFactor"
        :lens-size="lensSize"
        :show-ring="showRing"
        :duration="0.14"
        aria-label="悬浮放大镜示例图片"
        @move="handleMove"
      >
        <img
          src="/comparison-after.svg"
          alt="城市建筑夜景插图"
          class="lens-demo__media"
          draggable="false"
        />
      </Lens>

      <div class="lens-demo__meta">
        <span
          >状态：<strong>{{ isHovering ? '放大中' : '待机' }}</strong></span
        >
        <span>
          坐标：<strong>{{ Math.round(pointerPos.x) }}, {{ Math.round(pointerPos.y) }}</strong>
        </span>
        <span class="hint">聚焦后支持 Enter / 方向键 / Shift+方向键 / Esc</span>
      </div>
    </DemoCard>

    <DemoCard
      title="默认聚焦位置（defaultPosition）"
      description="初始即在指定坐标展示放大效果，鼠标进入后平滑跟随，移开后回到默认焦点。"
    >
      <div class="lens-demo__card">
        <Lens
          :zoom-factor="1.8"
          :lens-size="144"
          :default-position="{ x: 210, y: 112 }"
          :duration="0.14"
          aria-label="默认聚焦位置放大镜示例"
        >
          <img
            src="/comparison-before.svg"
            alt="建筑日景插图"
            class="lens-demo__media"
            draggable="false"
          />
        </Lens>
        <div class="lens-demo__caption">
          <h4>高细节局部预览</h4>
          <p>无需先悬浮即可在关键卖点处呈现放大镜，适合商品卡片与首屏引导。</p>
        </div>
      </div>
    </DemoCard>

    <DemoCard
      title="静态锁定模式（isStatic）"
      description="放大镜固定在指定坐标，不随指针移动，适合对比说明与可控导览。"
    >
      <div class="lens-demo__card">
        <Lens
          is-static
          :position="staticPosition"
          :zoom-factor="2.1"
          :lens-size="140"
          aria-label="静态锁定放大镜示例"
        >
          <img
            src="/comparison-after.svg"
            alt="静态锁定细节示例图"
            class="lens-demo__media"
            draggable="false"
          />
        </Lens>
        <div class="lens-demo__presets">
          <button
            v-for="(preset, index) in staticPresets"
            :key="preset.label"
            type="button"
            class="lens-demo__preset-btn"
            :class="{ 'is-active': activePreset === index }"
            @click="selectPreset(index)"
          >
            {{ preset.label }}
          </button>
        </div>
      </div>
    </DemoCard>

    <DemoCard
      title="自定义放大层（#lens 插槽）"
      description="常温层展示预览图，#lens 插槽可替换为高清原图或叠加参数标注层。"
      wide
    >
      <Lens :zoom-factor="1.75" :lens-size="176" :duration="0.14" aria-label="自定义放大层示例">
        <div class="lens-demo__blueprint">
          <svg
            viewBox="0 0 640 240"
            class="lens-demo__svg"
            role="img"
            aria-label="设计系统网格蓝图"
          >
            <defs>
              <pattern id="lens-grid-base" width="24" height="24" patternUnits="userSpaceOnUse">
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-opacity="0.08"
                  stroke-width="1"
                />
              </pattern>
            </defs>
            <rect width="640" height="240" fill="url(#lens-grid-base)" />
            <rect
              x="44"
              y="36"
              width="210"
              height="168"
              rx="14"
              fill="var(--w-color-surface, #ffffff)"
              stroke="var(--w-color-border, #cbd5e1)"
              stroke-width="1.5"
            />
            <rect
              x="64"
              y="58"
              width="96"
              height="14"
              rx="7"
              fill="var(--w-color-primary, #4f46e5)"
            />
            <rect
              x="64"
              y="84"
              width="160"
              height="8"
              rx="4"
              fill="currentColor"
              fill-opacity="0.18"
            />
            <rect
              x="64"
              y="102"
              width="132"
              height="8"
              rx="4"
              fill="currentColor"
              fill-opacity="0.12"
            />
            <rect
              x="64"
              y="134"
              width="170"
              height="48"
              rx="10"
              fill="var(--w-color-primary-soft, rgba(79, 70, 229, 0.1))"
            />
            <circle
              cx="456"
              cy="120"
              r="76"
              fill="none"
              stroke="var(--w-color-primary, #4f46e5)"
              stroke-opacity="0.28"
              stroke-width="2"
            />
            <circle
              cx="456"
              cy="120"
              r="46"
              fill="var(--w-color-primary-soft, rgba(79, 70, 229, 0.12))"
            />
            <circle cx="456" cy="120" r="14" fill="var(--w-color-primary, #4f46e5)" />
            <line
              x1="254"
              y1="120"
              x2="380"
              y2="120"
              stroke="var(--w-color-primary, #4f46e5)"
              stroke-dasharray="5 5"
              stroke-width="1.5"
            />
          </svg>
        </div>

        <template #lens>
          <div class="lens-demo__blueprint lens-demo__blueprint--annotated">
            <svg viewBox="0 0 640 240" class="lens-demo__svg" aria-hidden="true">
              <defs>
                <pattern id="lens-grid-hd" width="12" height="12" patternUnits="userSpaceOnUse">
                  <path
                    d="M 12 0 L 0 0 0 12"
                    fill="none"
                    stroke="#4f46e5"
                    stroke-opacity="0.16"
                    stroke-width="0.8"
                  />
                </pattern>
              </defs>
              <rect width="640" height="240" fill="url(#lens-grid-hd)" />
              <rect
                x="44"
                y="36"
                width="210"
                height="168"
                rx="14"
                fill="var(--w-color-surface, #ffffff)"
                stroke="#4f46e5"
                stroke-width="1.5"
              />
              <rect x="64" y="58" width="96" height="14" rx="7" fill="#4f46e5" />
              <rect
                x="64"
                y="84"
                width="160"
                height="8"
                rx="4"
                fill="currentColor"
                fill-opacity="0.28"
              />
              <rect
                x="64"
                y="102"
                width="132"
                height="8"
                rx="4"
                fill="currentColor"
                fill-opacity="0.2"
              />
              <rect x="64" y="134" width="170" height="48" rx="10" fill="rgba(79, 70, 229, 0.14)" />
              <text x="64" y="162" font-size="11" font-family="monospace" fill="#4f46e5">
                radius: 14px · pad: 20px
              </text>
              <text x="46" y="28" font-size="10" font-family="monospace" fill="#4f46e5">
                CARD 210 × 168
              </text>
              <circle cx="456" cy="120" r="76" fill="none" stroke="#4f46e5" stroke-width="2" />
              <circle
                cx="456"
                cy="120"
                r="46"
                fill="rgba(79, 70, 229, 0.16)"
                stroke="#4f46e5"
                stroke-dasharray="3 3"
              />
              <circle cx="456" cy="120" r="14" fill="#4f46e5" />
              <text x="412" y="214" font-size="10" font-family="monospace" fill="#4f46e5">
                R = 76px · zoom 1.75×
              </text>
              <line x1="254" y1="120" x2="380" y2="120" stroke="#4f46e5" stroke-width="1.5" />
              <text x="290" y="112" font-size="10" font-family="monospace" fill="#4f46e5">
                gap: 126px
              </text>
            </svg>
          </div>
        </template>
      </Lens>
      <p class="hint">移动放大镜扫过画布，可透视隐藏的尺寸标注与细分网格。</p>
    </DemoCard>
  </div>
</template>

<style lang="less" scoped>
.lens-demo__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-bottom: 14px;
}

.lens-demo__control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--w-color-text-secondary, #475569);
  font-size: var(--w-font-size-xs, 12px);

  input[type='range'] {
    width: 112px;
    accent-color: var(--w-color-primary, #4f46e5);
  }

  strong {
    min-width: 40px;
    color: var(--w-color-primary, #4f46e5);
    font-family: var(--w-font-family-mono, monospace);
  }
}

.lens-demo__checkbox {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--w-color-text-secondary, #475569);
  font-size: var(--w-font-size-xs, 12px);
  cursor: pointer;

  input {
    accent-color: var(--w-color-primary, #4f46e5);
  }
}

.lens-demo__media {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  user-select: none;
}

.lens-demo__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  color: var(--w-color-text-tertiary, #64748b);
  font-size: var(--w-font-size-xs, 12px);

  strong {
    color: var(--w-color-text, #0f172a);
    font-family: var(--w-font-family-mono, monospace);
  }

  .hint {
    margin: 0 0 0 auto;
  }
}

.lens-demo__card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lens-demo__caption {
  h4 {
    margin: 0;
    color: var(--w-color-text, #0f172a);
    font-size: var(--w-font-size-sm, 14px);
    font-weight: var(--w-font-weight-semibold, 600);
  }

  p {
    margin: 4px 0 0;
    color: var(--w-color-text-secondary, #475569);
    font-size: var(--w-font-size-xs, 12px);
    line-height: 1.6;
  }
}

.lens-demo__presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lens-demo__preset-btn {
  padding: 5px 12px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-sm, 6px);
  background: var(--w-color-surface, #ffffff);
  color: var(--w-color-text-secondary, #475569);
  font-size: var(--w-font-size-xs, 12px);
  cursor: pointer;
  transition:
    border-color var(--w-duration-fast, 120ms) ease,
    background-color var(--w-duration-fast, 120ms) ease,
    color var(--w-duration-fast, 120ms) ease;

  &:hover {
    border-color: var(--w-color-primary, #4f46e5);
    color: var(--w-color-primary, #4f46e5);
  }

  &.is-active {
    border-color: var(--w-color-primary, #4f46e5);
    background: var(--w-color-primary-soft, rgba(79, 70, 229, 0.1));
    color: var(--w-color-primary, #4f46e5);
    font-weight: var(--w-font-weight-medium, 500);
  }
}

.lens-demo__blueprint {
  width: 100%;
  background: var(--w-color-surface-subtle, #f8fafc);
  color: var(--w-color-text, #0f172a);
}

.lens-demo__svg {
  display: block;
  width: 100%;
  height: auto;
}
</style>
