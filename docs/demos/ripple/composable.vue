<script setup lang="ts">
import { ref } from 'vue'
import { useRipple } from '@wuhu-vue-ui/ripple'
import './demo.less'

const { createRipple } = useRipple()
const surface = ref<HTMLElement | null>(null)

function handlePointerDown(event: PointerEvent) {
  if (!surface.value) return
  createRipple(surface.value, event, {
    color: 'rgba(14, 165, 233, 0.35)',
    duration: 800,
  })
}
</script>

<template>
  <div class="ripple-demo">
    <div ref="surface" class="ripple-demo__surface" @pointerdown="handlePointerDown">
      pointerdown → createRipple(element, event, options)
    </div>
    <p class="ripple-demo__hint">
      使用 <code>useRipple()</code> 可在任意元素与自定义事件中创建波纹，返回的节点会自动移除。
    </p>
  </div>
</template>
