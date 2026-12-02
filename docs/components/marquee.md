# Marquee 无限滚动

无缝循环的跑马灯容器，适合展示 logo、标签、卡片或任意插槽内容。支持横向 / 纵向、反向、悬浮暂停，并在内容不足时自动补足副本。

<demo vue="../../playground/src/demos/marquee-demo.vue" />

## 行为说明

- **无缝循环**：所有副本放在同一条动画轨道内，每次位移正好是一份内容宽度加一个间距，因此首尾不会出现空白。
- **自动补足**：组件通过 `ResizeObserver` 测量容器与首份内容，内容不足一屏时自动增加副本（最多 20 份）；`repeat` 是最少副本数。
- **纵向滚动**：`direction="up"` / `"down"` 时请给组件或外层容器设置明确高度，否则无法裁切。
- **副本处理**：第二份及之后的副本带 `inert` 与 `aria-hidden`，不会被键盘聚焦或被读屏器重复播报。
- **暂停**：`pauseOnHover` 控制鼠标悬浮暂停；键盘焦点进入内容时始终暂停。
- **减少动态效果**：`prefers-reduced-motion: reduce` 下停止动画、隐藏多余副本，并允许容器滚动。

```vue
<script setup lang="ts">
import { Marquee } from '@wuhu-vue-ui/marquee'
</script>

<template>
  <Marquee direction="up" :duration="24" :gap="12" pause-on-hover>
    <article v-for="item in items" :key="item.id">
      {{ item.title }}
    </article>
  </Marquee>
</template>
```

## API

### Props

| 属性           | 类型                                  | 默认值   | 说明                                      |
| -------------- | ------------------------------------- | -------- | ----------------------------------------- |
| `direction`    | `'left' \| 'right' \| 'up' \| 'down'` | `'left'` | 滚动方向；`up` / `down` 为纵向            |
| `duration`     | `number \| string`                    | `40`     | 单次循环时长；数字按秒，字符串按 CSS 时间 |
| `gap`          | `number \| string`                    | `16`     | 内容间距；数字按 px，字符串按 CSS 长度    |
| `repeat`       | `number`                              | `4`      | 最少副本数，内容不足一屏时会自动增加      |
| `pauseOnHover` | `boolean`                             | `false`  | 鼠标悬浮时暂停动画                        |

### Slots

| 插槽      | 说明                               |
| --------- | ---------------------------------- |
| `default` | 滚动内容，会被复制多份用于无缝循环 |

### CSS 变量

| 变量                   | 默认值 | 说明         |
| ---------------------- | ------ | ------------ |
| `--w-marquee-duration` | `40s`  | 单次循环时长 |
| `--w-marquee-gap`      | `16px` | 内容间距     |

`duration` 与 `gap` props 会写入对应 CSS 变量，也可以在外部通过变量覆盖。
