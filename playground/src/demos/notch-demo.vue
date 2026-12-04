<script setup lang="ts">
import { computed, ref } from 'vue'
import { Notch } from '@wuhu-vue-ui/notch'
import type { NotchItem } from '@wuhu-vue-ui/notch'
import DemoCard from '../components/demo-card.vue'

const backgrounds: Record<string, string> = {
  indigo: '#eef2ff',
  emerald: '#ecfdf5',
  rose: '#fff1f2',
}

const alignments: Record<string, string> = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
}

const background = ref('indigo')
const alignment = ref('center')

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

function handleChange(itemId: string, optionId: string) {
  if (itemId === 'color') background.value = optionId
  else alignment.value = optionId
}
</script>

<template>
  <DemoCard
    title="灵动岛式控制栏"
    description="分组触发按钮，点击后在同一个胶囊内展开选项面板；支持键盘方向键、Esc 与点击外部关闭。"
    wide
  >
    <div class="notch-demo">
      <div class="notch-demo__preview" :style="previewStyle">
        <div class="notch-demo__content">
          <strong>Dynamic Island</strong>
          <span>通过上方控制栏切换背景色与对齐方式。</span>
        </div>
      </div>

      <Notch
        :items="items"
        :fixed="false"
        align="center"
        :accent-color="'#5a54f9'"
        aria-label="预览控制栏"
        @change="handleChange"
      />
    </div>
  </DemoCard>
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
}
</style>
