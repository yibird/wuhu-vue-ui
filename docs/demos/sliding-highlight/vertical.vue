<script setup lang="ts">
import { SlidingHighlight } from '@wuhu-vue-ui/sliding-highlight'
import './demo.less'

const items = ['工作台', '用户管理', '系统设置', '操作日志']
</script>

<template>
  <div style="padding: 10px">
    <SlidingHighlight class="sliding-list" :inset="0" :classes="{ pill: 'sliding-list__pill' }">
      <button v-for="item in items" :key="item" type="button" class="sliding-list__item">
        <span class="sliding-list__dot" />
        {{ item }}
      </button>
    </SlidingHighlight>
  </div>
</template>
