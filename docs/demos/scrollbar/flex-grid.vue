<script setup lang="ts">
import { Scrollbar } from '@wuhu-vue-ui/scrollbar'
import './demo.less'

const items = [
  { title: 'Dashboard', desc: '固定头部与底部，中间区域独立滚动。' },
  { title: 'Workspace', desc: 'Flex 布局通过 flex: 1 填满剩余空间。' },
  { title: 'Timeline', desc: 'Grid 使用 1fr 轨道承载滚动区域。' },
  { title: 'Activity', desc: '父级高度确定后才会产生内部滚动。' },
  { title: 'Members', desc: 'min-height: 0 避免被内容撑开。' },
  { title: 'Settings', desc: '横向与纵向滚动条都自动适配。' },
  { title: 'Billing', desc: '滚动条悬浮时显示，移出后隐藏。' },
  { title: 'Archive', desc: '适用于面板、抽屉和分栏布局。' },
]
</script>

<template>
  <div class="scrollbar-layout-demo">
    <section class="scrollbar-layout-demo__panel">
      <header class="scrollbar-layout-demo__head">
        <span>Flex 布局</span>
        <code>flex: 1 + min-height: 0</code>
      </header>
      <div class="scrollbar-layout-demo__flex">
        <div class="scrollbar-layout-demo__fixed">固定头部</div>
        <Scrollbar class="scrollbar-layout-demo__body">
          <div class="scroll-list">
            <div v-for="(item, index) in items" :key="item.title" class="scroll-list__item">
              <span class="scroll-list__index">{{ String(index + 1).padStart(2, '0') }}</span>
              <div>
                <strong>{{ item.title }}</strong>
                <span>{{ item.desc }}</span>
              </div>
            </div>
          </div>
        </Scrollbar>
        <div class="scrollbar-layout-demo__fixed is-footer">固定底部</div>
      </div>
    </section>

    <section class="scrollbar-layout-demo__panel">
      <header class="scrollbar-layout-demo__head">
        <span>Grid 布局</span>
        <code>grid-template-rows: auto 1fr</code>
      </header>
      <div class="scrollbar-layout-demo__grid">
        <div class="scrollbar-layout-demo__fixed">固定头部</div>
        <Scrollbar class="scrollbar-layout-demo__grid-body">
          <div class="scroll-list">
            <div v-for="(item, index) in items" :key="item.title" class="scroll-list__item">
              <span class="scroll-list__index">{{ String(index + 1).padStart(2, '0') }}</span>
              <div>
                <strong>{{ item.title }}</strong>
                <span>{{ item.desc }}</span>
              </div>
            </div>
          </div>
        </Scrollbar>
      </div>
    </section>
  </div>
</template>
