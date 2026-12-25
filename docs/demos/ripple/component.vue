<script setup lang="ts">
import { Ripple } from '@wuhu-vue-ui/ripple'
import './demo.less'
</script>

<template>
  <div class="ripple-demo">
    <div class="ripple-demo__row">
      <Ripple tag="button" type="button" class="button button--primary" trigger="click">
        组件按钮
      </Ripple>
      <Ripple
        tag="div"
        center
        :duration="800"
        class="ripple-demo__surface ripple-demo__surface--inline"
      >
        中心扩散容器
      </Ripple>
    </div>
    <p class="ripple-demo__hint">
      需要语义化标签或组件级控制时可使用 <code>Ripple</code>，class、style 与原生事件自动透传。
    </p>
  </div>
</template>
