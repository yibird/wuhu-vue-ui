<script setup lang="ts">
import { Scrollbar } from '@wuhu-vue-ui/scrollbar'
import './demo.less'

const items = [
  { title: 'Scrollbar', desc: '复刻原生滚动体验，同时完全自定义滚动条样式。' },
  { title: 'Lazy Container', desc: '基于 IntersectionObserver 的懒加载容器。' },
  { title: 'Resize Container', desc: '基于 ResizeObserver 的尺寸监听。' },
  { title: 'Error Boundary', desc: '捕获子组件渲染错误，支持失败回退与重试。' },
  { title: 'Number Ticker', desc: '逐位滚动的数字动画，适合数据大屏与指标卡。' },
  { title: 'Time', desc: '自动刷新的相对时间，支持 Intl 与自定义格式化。' },
  { title: 'Copy', desc: '安全降级的剪贴板能力，成功与失败状态可感知。' },
]
</script>

<template>
  <Scrollbar height="220px" always class="demo-scrollbar scrollbar-custom">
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
</template>
