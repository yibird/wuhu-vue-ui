<script setup lang="ts">
import { computed, ref } from 'vue'
import { Notch } from '@wuhu-vue-ui/notch'
import type { NotchItem } from '@wuhu-vue-ui/notch'
import DemoCard from '../components/demo-card.vue'

const backgrounds: Record<string, string> = {
  indigo: 'color-mix(in srgb, #6366f1 14%, var(--w-color-surface, #fff))',
  emerald: 'color-mix(in srgb, #10b981 14%, var(--w-color-surface, #fff))',
  rose: 'color-mix(in srgb, #f43f5e 14%, var(--w-color-surface, #fff))',
}

const alignments: Record<string, string> = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
}

const background = ref('indigo')
const alignment = ref('center')
/** Inline demos use `position` to control the open direction. */
const openPosition = ref<'top' | 'bottom'>('bottom')

const items: NotchItem[] = [
  {
    id: 'color',
    label: '背景',
    icon: '🎨',
    options: [
      { id: 'indigo', label: '靛蓝' },
      { id: 'emerald', label: '薄荷' },
      { id: 'rose', label: '玫瑰' },
    ],
  },
  {
    id: 'align',
    label: '对齐',
    icon: '¶',
    options: [
      { id: 'left', label: '左对齐' },
      { id: 'center', label: '居中' },
      { id: 'right', label: '右对齐' },
    ],
  },
]

const previewStyle = computed(() => ({
  background: backgrounds[background.value],
  justifyContent: alignments[alignment.value],
}))

const darkPreviewStyle = computed(() => ({
  justifyContent: alignments[alignment.value],
}))

function handleChange(itemId: string, optionId: string) {
  if (itemId === 'color') background.value = optionId
  else alignment.value = optionId
}
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="灵动岛式控制栏"
      description="分组触发按钮，点击后在同一个胶囊内展开选项面板；position 同时控制贴边与展开方向（bottom 向上、top 向下），支持键盘方向键、Esc 与点击外部关闭。"
      wide
    >
      <div class="notch-demo">
        <div class="notch-demo__preview" :style="previewStyle">
          <div class="notch-demo__content">
            <strong>Dynamic Island</strong>
            <span>通过下方控制栏切换背景色与对齐方式。</span>
          </div>
        </div>

        <div class="notch-demo__direction" role="group" aria-label="面板展开方向">
          <button
            type="button"
            class="button button--small"
            :class="{ 'is-active': openPosition === 'bottom' }"
            @click="openPosition = 'bottom'"
          >
            向上展开
          </button>
          <button
            type="button"
            class="button button--small"
            :class="{ 'is-active': openPosition === 'top' }"
            @click="openPosition = 'top'"
          >
            向下展开
          </button>
        </div>

        <!-- Reserve the open-panel height so expanding the inline notch does not
             change the surrounding card height. -->
        <div
          class="notch-demo__stage"
          :class="{ 'notch-demo__stage--down': openPosition === 'top' }"
        >
          <Notch
            :items="items"
            :fixed="false"
            :position="openPosition"
            align="center"
            :accent-color="'#5a54f9'"
            @change="handleChange"
          />
        </div>
      </div>
    </DemoCard>

    <DemoCard
      title="暗黑模式"
      description="将 Notch 放入 data-theme='dark' 容器即切换为暗色外壳；系统暗色偏好下也会自动生效。"
      wide
    >
      <div class="notch-demo notch-demo--dark" data-theme="dark">
        <div class="notch-demo__preview" :style="darkPreviewStyle">
          <div class="notch-demo__content">
            <strong>Dynamic Island · Dark</strong>
            <span>暗色外壳与中性选中态，强调色仅用于右侧指示点。</span>
          </div>
        </div>

        <div class="notch-demo__stage">
          <Notch
            :items="items"
            :fixed="false"
            position="top"
            align="center"
            :accent-color="'#818cf8'"
            @change="handleChange"
          />
        </div>
      </div>
    </DemoCard>
  </div>
</template>

<style lang="less">
.notch-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: center;

  &__preview {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 150px;
    padding: 24px;
    border: 1px solid var(--w-color-border);
    border-radius: var(--w-radius-lg, 12px);
    transition: background-color 220ms ease;
  }

  &__content {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-width: 320px;
    color: var(--w-color-text);

    strong {
      font-size: 15px;
    }

    span {
      color: var(--w-color-text-tertiary);
      font-size: 12px;
    }
  }

  &__direction {
    display: flex;
    justify-content: center;
    gap: 8px;

    .button.is-active {
      border-color: var(--w-color-primary, #5a54f9);
      color: var(--w-color-primary, #5a54f9);
    }
  }

  &--dark &__preview {
    border-color: rgba(255, 255, 255, 0.12);
    background: #0b1220;
  }

  &--dark &__content {
    color: #f8fafc;

    span {
      color: #94a3b8;
    }
  }

  &__stage {
    display: flex;
    /* position="bottom" pins the bar to the bottom of the stage so the panel
     * grows upward like the reference notch. */
    align-items: flex-end;
    justify-content: center;
    width: 100%;
    height: 220px;
  }

  &--dark &__stage,
  &__stage--down {
    align-items: flex-start;
  }
}
</style>
