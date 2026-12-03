<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Segmented, Slider } from 'antdv-next'
import {
  MOTION_GROUP_SPRING_PRESETS,
  MotionGroup,
  type MotionGroupSpring,
  type MotionGroupSpringPreset,
} from '@wuhu-vue-ui/motion-group'

interface Tile {
  id: number
  title: string
  tag: string
  accent: string
}

type SpringMode = MotionGroupSpringPreset | 'off'

const modeOptions: { label: string; value: SpringMode }[] = [
  { label: 'Default', value: 'default' },
  { label: 'Gentle', value: 'gentle' },
  { label: 'Snappy', value: 'snappy' },
  { label: 'Bouncy', value: 'bouncy' },
  { label: 'CSS 缓动', value: 'off' },
]

const mode = ref<SpringMode>('bouncy')
const stiffness = ref(MOTION_GROUP_SPRING_PRESETS.bouncy.stiffness)
const damping = ref(MOTION_GROUP_SPRING_PRESETS.bouncy.damping)
const columns = ref<2 | 3>(3)

const tiles = ref<Tile[]>([
  { id: 1, title: '动效引擎', tag: 'Physics', accent: '#4f46e5' },
  { id: 2, title: '速度继承', tag: 'Interrupt', accent: '#0891b2' },
  { id: 3, title: '合成线程', tag: 'WAAPI', accent: '#059669' },
  { id: 4, title: '布局补位', tag: 'FLIP', accent: '#d97706' },
  { id: 5, title: '网格切换', tag: 'Layout', accent: '#db2777' },
  { id: 6, title: '弹性阻尼', tag: 'Spring', accent: '#7c3aed' },
])

function selectMode(next: string | number) {
  const value = next as SpringMode
  mode.value = value
  if (value !== 'off') {
    stiffness.value = MOTION_GROUP_SPRING_PRESETS[value].stiffness
    damping.value = MOTION_GROUP_SPRING_PRESETS[value].damping
  }
}

const springProp = computed<MotionGroupSpring>(() =>
  mode.value === 'off' ? false : { stiffness: stiffness.value, damping: damping.value, mass: 1 },
)

function shuffle() {
  const next = [...tiles.value]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1))
    const current = next[index]!
    next[index] = next[target]!
    next[target] = current
  }
  tiles.value = next
}

function reverse() {
  const next: Tile[] = []
  for (let index = tiles.value.length - 1; index >= 0; index -= 1) {
    next.push(tiles.value[index]!)
  }
  tiles.value = next
}

function toggleColumns() {
  columns.value = columns.value === 3 ? 2 : 3
}
</script>

<template>
  <div class="spring-layout-demo">
    <div class="spring-layout-demo__bar">
      <Segmented :value="mode" :options="modeOptions" @change="selectMode" />
      <div class="spring-layout-demo__actions">
        <Button type="primary" @click="shuffle">快速打乱</Button>
        <Button @click="reverse">翻转顺序</Button>
        <Button @click="toggleColumns">切换 {{ columns === 3 ? '2 列' : '3 列' }}</Button>
      </div>
    </div>

    <div v-if="mode !== 'off'" class="spring-layout-demo__sliders">
      <label>
        <span>刚度 stiffness · {{ stiffness }}</span>
        <Slider v-model:value="stiffness" :min="120" :max="680" :step="10" />
      </label>
      <label>
        <span>阻尼 damping · {{ damping }}</span>
        <Slider v-model:value="damping" :min="10" :max="50" :step="1" />
      </label>
    </div>

    <MotionGroup
      animation="slide-up"
      :spring="springProp"
      class="spring-layout-demo__grid"
      :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
    >
      <div v-for="tile in tiles" :key="tile.id" class="spring-tile">
        <span class="spring-tile__dot" :style="{ background: tile.accent }" aria-hidden="true" />
        <div class="spring-tile__body">
          <strong>{{ tile.title }}</strong>
          <span>{{ tile.tag }}</span>
        </div>
        <span class="spring-tile__id">#{{ tile.id }}</span>
      </div>
    </MotionGroup>
  </div>
</template>

<style lang="less">
.spring-layout-demo {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.spring-layout-demo__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.spring-layout-demo__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  .ant-btn {
    height: 28px;
    padding-inline: 10px;
    font-size: 12px;
  }
}

.spring-layout-demo__sliders {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 10px 14px;
  border: 1px solid var(--w-color-border);
  border-radius: 10px;
  background: var(--w-color-surface-subtle);

  label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--w-color-text-secondary);
    font-size: 11px;
  }
}

.spring-layout-demo__grid {
  position: relative;
  display: grid;
  gap: 10px;
}

.spring-tile {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--w-color-border);
  border-radius: 10px;
  background: var(--w-color-surface);
  box-shadow: var(--w-shadow-sm);
  transition:
    border-color 180ms ease,
    box-shadow 180ms ease;

  &:hover {
    border-color: var(--w-color-border-strong, var(--w-color-border));
    box-shadow: var(--w-shadow-md, var(--w-shadow-sm));
  }

  &__dot {
    width: 9px;
    height: 9px;
    flex: none;
    border-radius: 999px;
  }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    margin-right: auto;

    strong {
      color: var(--w-color-text);
      font-size: 13px;
      font-weight: 600;
    }

    span {
      color: var(--w-color-text-tertiary);
      font-size: 11px;
    }
  }

  &__id {
    color: var(--w-color-text-tertiary);
    font-family: var(--w-font-family-mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
}
</style>
