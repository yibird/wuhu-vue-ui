<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { CountDown } from '@wuhu-vue-ui/count-down'

const textTimer = ref<InstanceType<typeof CountDown> | null>(null)
const slotTimer = ref<InstanceType<typeof CountDown> | null>(null)
</script>

<template>
  <div class="row">
    <div class="item">
      <span class="label">finish-text：</span>
      <CountDown ref="textTimer" :duration="5_000" finish-text="活动已结束" />
      <Button @click="textTimer?.reset()">重来</Button>
    </div>

    <div class="item">
      <span class="label">自定义插槽：</span>
      <CountDown ref="slotTimer" :duration="5_000" :interval="100">
        <template #default="{ seconds, milliseconds }">
          <span class="chip">{{ seconds }}s</span>
          <span class="chip">{{ String(milliseconds).padStart(3, '0') }}ms</span>
        </template>
        <template #finished>
          <span class="done">已归零</span>
        </template>
      </CountDown>
      <Button @click="slotTimer?.reset()">重来</Button>
    </div>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.label {
  color: var(--w-color-text-secondary);
}

.chip {
  display: inline-block;
  margin-right: 4px;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--w-color-primary-soft);
  color: var(--w-color-primary);
  font-family: var(--w-font-family-mono);
}

.done {
  color: var(--w-color-danger);
  font-weight: 600;
}
</style>
