<script setup lang="ts">
import { ref } from 'vue'
import { Segmented, Select } from 'antdv-next'
import { Time } from '@wuhu-vue-ui/time'

const now = Date.now()
const locale = ref('zh-CN')
const numeric = ref<Intl.RelativeTimeFormatNumeric>('auto')
const formatStyle = ref<Intl.RelativeTimeFormatStyle>('long')

const locales = [
  { label: '简体中文', value: 'zh-CN' },
  { label: 'English', value: 'en' },
  { label: '日本語', value: 'ja' },
]
const numerics: { label: string; value: Intl.RelativeTimeFormatNumeric }[] = [
  { label: 'auto', value: 'auto' },
  { label: 'always', value: 'always' },
]
const styles: { label: string; value: Intl.RelativeTimeFormatStyle }[] = [
  { label: 'long', value: 'long' },
  { label: 'short', value: 'short' },
  { label: 'narrow', value: 'narrow' },
]
</script>

<template>
  <div class="controls">
    <Select v-model:value="locale" :options="locales" style="width: 112px" />
    <Segmented v-model:value="numeric" :options="numerics" />
    <Segmented v-model:value="formatStyle" :options="styles" />
  </div>

  <div class="rows">
    <div>
      <span>1 天前：</span>
      <Time
        :time="now - 24 * 60 * 60_000"
        :now="now"
        :locale="locale"
        :numeric="numeric"
        :format-style="formatStyle"
      />
    </div>
    <div>
      <span>15 分钟前：</span>
      <Time
        :time="now - 15 * 60_000"
        :now="now"
        :locale="locale"
        :numeric="numeric"
        :format-style="formatStyle"
      />
    </div>
  </div>
</template>

<style scoped>
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 14px;
}

.rows span {
  color: var(--w-color-text-secondary);
}
</style>
