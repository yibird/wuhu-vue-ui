<script setup lang="ts">
import { ref } from 'vue'
import { vRipple } from '@wuhu-vue-ui/ripple'
import './demo.less'

const disabled = ref(true)
</script>

<template>
  <div class="ripple-demo">
    <div class="ripple-demo__row">
      <label class="ripple-demo__toggle">
        <input v-model="disabled" type="checkbox" />
        禁用波纹
      </label>
      <button
        v-ripple="{ disabled, color: 'rgba(79, 70, 229, 0.32)' }"
        type="button"
        class="button"
      >
        {{ disabled ? '当前无波纹' : '点击查看波纹' }}
      </button>
    </div>
    <p class="ripple-demo__hint">
      <code>disabled</code> 只阻止波纹创建，不会禁用按钮本身的点击、焦点或业务逻辑。
    </p>
  </div>
</template>
