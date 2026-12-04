# Animated Tooltip 动态头像提示

重叠头像组与弹簧物理悬浮提示卡：复用 `@wuhu-vue-ui/tooltip` 的 Floating UI 定位、Teleport、暗色主题同步与无障碍能力，并在指针滑过头像时驱动提示卡实时产生弹簧弹入、随指针方向倾斜（`rotate`）与水平跟随（`translateX`）。

<demo vue="../../playground/src/demos/animated-tooltip-demo.vue" />

## 基础用法

传入 `items` 数组即可渲染重叠头像栈；`image` 缺省或加载失败时会自动回退到姓名首字母徽章。

```vue
<script setup lang="ts">
import { AnimatedTooltip } from '@wuhu-vue-ui/animated-tooltip'
import type { AnimatedTooltipItem } from '@wuhu-vue-ui/animated-tooltip'

const items: AnimatedTooltipItem[] = [
  { id: 1, name: '林知遥', designation: '设计系统负责人', image: '/avatars/lin.png' },
  { id: 2, name: '陈序', designation: '前端架构师', image: '/avatars/chen.png' },
  { id: 3, name: '沈微澜', designation: '交互动效设计师', image: '/avatars/shen.png' },
]
</script>

<template>
  <AnimatedTooltip :items="items" aria-label="核心团队" @select="onSelect" />
</template>
```

## 交互与物理特性

- **复用内置 `Tooltip`**：浮层定位、视口自动翻转与边界防裁切、Teleport 到 `body`、`role="tooltip"` / `aria-describedby` 无障碍关联、暗色主题镜像以及离场过渡全部复用 `@wuhu-vue-ui/tooltip`。
- **弹簧追踪动效**：指针在头像上横向移动时，根据相对中心点的归一化偏移驱动 `rotate`（默认 ±18°）与 `translateX`（默认 ±20px）双通道弹簧物理；移入时叠加轻微弹跳缩放，快速划过多个头像时离场卡片会冻结最后一帧姿态平滑淡出，不会出现跳变。
- **键盘与无障碍**：每个头像为原生 `<button>`，支持 `Tab` 聚焦触发居中提示、`Enter` / `Space` 触发 `select` 事件，以及 `Escape` 关闭提示；当系统开启 `prefers-reduced-motion: reduce` 时自动停用弹跳与倾斜动画。

## API

### Props

| 属性            | 类型                             | 默认值   | 说明                                              |
| --------------- | -------------------------------- | -------- | ------------------------------------------------- |
| `items`         | `AnimatedTooltipItem[]`          | `[]`     | 头像项目列表                                      |
| `size`          | `number`                         | `56`     | 头像直径（px）                                    |
| `overlap`       | `number`                         | `16`     | 相邻头像横向重叠距离（px）                        |
| `placement`     | `TooltipPlacement`               | `'top'`  | 提示卡默认弹出方向，空间不足时由 Floating UI 翻转 |
| `offset`        | `number`                         | `12`     | 提示卡与头像之间的间距（px）                      |
| `maxRotate`     | `number`                         | `18`     | 指针到达头像边缘时的最大倾斜角度（deg）           |
| `maxTranslateX` | `number`                         | `20`     | 指针到达头像边缘时的最大水平跟随位移（px）        |
| `showGlow`      | `boolean`                        | `true`   | 是否展示提示卡底部的翠绿 + 天蓝双层流光边线       |
| `teleportTo`    | `string \| HTMLElement \| false` | `'body'` | 透传给内置 `Tooltip` 的 Teleport 目标             |

### AnimatedTooltipItem

| 字段          | 类型                      | 说明                                       |
| ------------- | ------------------------- | ------------------------------------------ |
| `id`          | `string \| number`        | 唯一标识                                   |
| `name`        | `string`                  | 名称，显示在提示卡主标题与 `aria-label` 中 |
| `designation` | `string`                  | 职位或副标题                               |
| `image`       | `string`                  | 头像图片地址，缺省或加载失败时显示首字母   |
| `alt`         | `string`                  | 自定义图片替代文本，默认同 `name`          |
| `disabled`    | `boolean`                 | 禁用悬浮、聚焦与点击交互                   |
| `meta`        | `Record<string, unknown>` | 透传的业务扩展元数据                       |

### Emits

| 事件            | 参数            | 说明                                |
| --------------- | --------------- | ----------------------------------- |
| `select`        | `(item, event)` | 点击或键盘激活头像时触发            |
| `active-change` | `(item, index)` | 当前高亮项变化时触发，离开时为 `-1` |

### Slots

| 插槽      | 参数                      | 说明                 |
| --------- | ------------------------- | -------------------- |
| `avatar`  | `{ item, index, active }` | 自定义圆形头像区内容 |
| `tooltip` | `{ item, index, active }` | 自定义提示卡内部内容 |

## 样式

### CSS 变量

| 变量                                     | 默认值                      | 说明             |
| ---------------------------------------- | --------------------------- | ---------------- |
| `--w-animated-tooltip-size`              | `56px`                      | 头像直径         |
| `--w-animated-tooltip-overlap`           | `16px`                      | 头像重叠距离     |
| `--w-animated-tooltip-ring-color`        | `#ffffff`（暗色 `#0f172a`） | 头像外描边环颜色 |
| `--w-animated-tooltip-card-bg`           | `#09090b`（暗色 `#18181b`） | 提示卡背景色     |
| `--w-animated-tooltip-card-radius`       | `8px`                       | 提示卡圆角       |
| `--w-animated-tooltip-card-padding`      | `8px 16px`                  | 提示卡内边距     |
| `--w-animated-tooltip-name-color`        | `#ffffff`                   | 提示卡主标题颜色 |
| `--w-animated-tooltip-designation-color` | `rgba(248, 250, 252, 0.78)` | 提示卡副标题颜色 |
| `--w-animated-tooltip-glow-emerald`      | `#10b981`                   | 底部翠绿流光主色 |
| `--w-animated-tooltip-glow-sky`          | `#0ea5e9`                   | 底部天蓝流光主色 |
