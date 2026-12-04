<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { Time } from '@wuhu-vue-ui/time'

const createdAt = ref(Date.now() - 8_000)
const ticks = ref(0)
</script>

<template>
  <Time :time="createdAt" :refresh-interval="1000" @refresh="ticks += 1">
    <template #default="{ relative, title, refresh }">
      <div class="bar">
        <span :title="title">{{ relative }}</span>
        <span class="meta">已刷新 {{ ticks }} 次</span>
        <Button @click="refresh">立即刷新</Button>
        <Button @click="createdAt = Date.now()">重置为刚刚</Button>
      </div>
    </template>
  </Time>
</template>

<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 14px;
}

.meta {
  color: var(--w-color-text-secondary);
  font-size: 12px;
}
</style>
