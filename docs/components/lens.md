# Lens 图片放大镜

圆形局部放大镜容器，用于放大图片或任意插槽内容。支持鼠标悬浮实时跟随、默认聚焦位、静态锁定、受控坐标、键盘操作与自定义放大层插槽。

<demo vue="../../playground/src/demos/lens-demo.vue" />

## 行为说明

- **平滑显隐与零延迟追踪**：通过注册 CSS `@property` 仅对遮罩半径、透明度与镜框缩放执行过渡，坐标变量实时更新，避免指针拖拽感。
- **默认聚焦位置（`defaultPosition`）**：传入后在未悬浮时即停留在指定坐标展示局部放大；指针进入时实时跟随，移开后恢复至默认坐标。
- **静态锁定（`isStatic`）**：将放大镜固定在 `position`（或 `defaultPosition`）位置，不响应指针移动；配合 `position` 响应式更新可实现导览点切换。
- **自定义放大层（`#lens`）**：默认复用默认插槽内容放大；提供 `#lens` 插槽时可替换为高清原图或带标注的透视图层。
- **可访问性与无障碍**：底层内容始终可见且保持独立交互与键盘可达，放大层带 `inert` 与 `aria-hidden="true"` 且 `pointer-events: none`；交互模式下支持 `Enter` / `Space` 切换、方向键微调（`Shift` 为 4 倍步长）与 `Escape` 关闭；`prefers-reduced-motion: reduce` 下自动关闭动画过渡。

```vue
<script setup lang="ts">
import { Lens } from '@wuhu-vue-ui/lens'
</script>

<template>
  <Lens :zoom-factor="2" :lens-size="180" :default-position="{ x: 240, y: 140 }">
    <img src="/product.jpg" alt="商品详情图" />
  </Lens>
</template>
```

## API

### Props

| 属性              | 类型           | 默认值             | 说明                                                      |
| ----------------- | -------------- | ------------------ | --------------------------------------------------------- |
| `zoomFactor`      | `number`       | `1.3`              | 放大倍率                                                  |
| `lensSize`        | `number`       | `170`              | 圆形放大镜直径（px）                                      |
| `position`        | `LensPosition` | —                  | 受控放大镜中心坐标 `{ x, y }`，支持 `v-model:position`    |
| `defaultPosition` | `LensPosition` | —                  | 初始及非悬浮态的默认聚焦坐标 `{ x, y }`                   |
| `isStatic`        | `boolean`      | `false`            | 静态锁定模式，放大镜固定在指定坐标不随指针移动            |
| `hovering`        | `boolean`      | —                  | 受控悬浮状态，支持 `v-model:hovering`                     |
| `duration`        | `number`       | `0.1`              | 放大镜显隐过渡时长（秒）                                  |
| `lensColor`       | `string`       | `'black'`          | `radial-gradient` 遮罩色，配合透明度可实现半透明混合效果  |
| `showRing`        | `boolean`      | `true`             | 是否显示圆形光学镜框高光与投影                            |
| `ariaLabel`       | `string`       | `'图片放大镜区域'` | 根容器的 `aria-label`                                     |
| `disabled`        | `boolean`      | `false`            | 禁用放大镜交互与显示                                      |
| `keyboardStep`    | `number`       | `16`               | 方向键单次移动步长（px），按住 `Shift` 为 4 倍步长        |
| `classes`         | `LensClasses`  | —                  | 语义化类名：`root` / `content` / `lens` / `zoom` / `ring` |
| `styles`          | `LensStyles`   | —                  | 语义化样式：`root` / `content` / `lens` / `zoom` / `ring` |

### Emits

| 事件              | 参数                     | 说明                                        |
| ----------------- | ------------------------ | ------------------------------------------- |
| `update:position` | `position: LensPosition` | 坐标变化时触发，用于 `v-model:position`     |
| `update:hovering` | `hovering: boolean`      | 悬浮状态变化时触发，用于 `v-model:hovering` |
| `move`            | `position: LensPosition` | 指针、键盘或方法更新放大镜坐标时触发        |
| `enter`           | `position: LensPosition` | 指针进入并激活放大镜时触发                  |
| `leave`           | —                        | 指针离开或关闭放大镜时触发                  |

### Slots

| 插槽      | 参数            | 说明                                                 |
| --------- | --------------- | ---------------------------------------------------- |
| `default` | `LensSlotProps` | 底层展示内容（图片或任意元素），默认也会作为放大源   |
| `lens`    | `LensSlotProps` | 可选，替换放大镜内部渲染内容（如高清原图或标注图层） |

### 实例方法与状态

| 成员                    | 类型                                | 说明                         |
| ----------------------- | ----------------------------------- | ---------------------------- |
| `isActive`              | `ComputedRef<boolean>`              | 当前放大镜是否可见           |
| `isHovering`            | `ComputedRef<boolean>`              | 当前是否处于指针悬浮态       |
| `position`              | `ComputedRef<LensPosition>`         | 当前放大镜中心坐标           |
| `setPosition(position)` | `(position: LensPosition) => void`  | 程序化设置坐标               |
| `show(position?)`       | `(position?: LensPosition) => void` | 显示放大镜，可选同时指定坐标 |
| `hide()`                | `() => void`                        | 隐藏放大镜直至下次交互       |
| `focus()`               | `() => void`                        | 将键盘焦点移至放大镜容器     |

### CSS 变量

| 变量                        | 默认值                       | 说明         |
| --------------------------- | ---------------------------- | ------------ |
| `--w-lens-radius`           | `12px`                       | 根容器圆角   |
| `--w-lens-size`             | `170px`                      | 放大镜直径   |
| `--w-lens-zoom`             | `1.3`                        | 放大倍率     |
| `--w-lens-duration`         | `0.1s`                       | 显隐过渡时长 |
| `--w-lens-easing`           | `cubic-bezier(0.2, 0, 0, 1)` | 过渡缓动曲线 |
| `--w-lens-mask-color`       | `#000000`                    | 径向遮罩色   |
| `--w-lens-ring-border`      | `rgba(255, 255, 255, 0.72)`  | 镜框外描边色 |
| `--w-lens-ring-inner`       | `rgba(255, 255, 255, 0.32)`  | 镜框内高光色 |
| `--w-lens-ring-shadow`      | `0 8px 24px -6px ...`        | 镜框投影     |
| `--w-lens-focus-ring-width` | `2px`                        | 焦点轮廓线宽 |
| `--w-lens-focus-ring-color` | `#4f46e5`（暗色 `#8e98f9`）  | 焦点轮廓颜色 |
| `--w-lens-opacity-disabled` | `0.55`                       | 禁用态透明度 |

### 类名

| 类名                                                          | 说明                       |
| ------------------------------------------------------------- | -------------------------- |
| `.w-lens`                                                     | 根容器                     |
| `.is-active` / `.is-hovering` / `.is-static` / `.is-disabled` | 激活、悬浮、静态与禁用状态 |
| `.w-lens__content`                                            | 底层原始内容包裹层         |
| `.w-lens__layer`                                              | 圆形径向遮罩层             |
| `.w-lens__zoom`                                               | 缩放后的内容层             |
| `.w-lens__ring`                                               | 圆形光学镜框装饰层         |
