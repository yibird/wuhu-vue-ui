<script setup lang="ts">
import { MotionGroup } from '@wuhu-vue-ui/motion-group'
import './demo.less'
</script>

<template>
  <MotionGroup disabled tag="div" class="sortable-filter-list">
    <article class="status-card status-card--doing">
      <span class="status-card__dot" aria-hidden="true" />
      <div class="status-card__main">
        <strong>无动画列表</strong>
        <span>结构与普通列表一致</span>
      </div>
    </article>
    <article class="status-card status-card--done">
      <span class="status-card__dot" aria-hidden="true" />
      <div class="status-card__main">
        <strong>稳定渲染</strong>
        <span>适合性能敏感场景</span>
      </div>
    </article>
  </MotionGroup>
</template>
