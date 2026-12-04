<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { CountDown } from '@wuhu-vue-ui/count-down'

const timerRef = ref<InstanceType<typeof CountDown> | null>(null)
const remaining = ref(10_000)

function addFiveSeconds() {
  remaining.value += 5_000
  timerRef.value?.start()
}

function resetTenSeconds() {
  remaining.value = 10_000
  timerRef.value?.start()
}
</script>

<template>
  <div class="bar">
    <CountDown ref="timerRef" v-model:remaining="remaining" :interval="100" format="mm:ss.SSS" />
    <Button @click="addFiveSeconds">+5 秒</Button>
    <Button @click="resetTenSeconds">设为 10 秒</Button>
  </div>
  <p class="tip">外部受控值：{{ remaining }} ms</p>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 600;
}

.tip {
  margin: 8px 0 0;
  color: var(--w-color-text-secondary);
  font-size: 12px;
}
</style>
