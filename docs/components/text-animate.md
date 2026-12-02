# Text Animate 文本动画

按字符、词组、行或整段错峰入场的文本动画组件，内置 10 套动效预设、视口触发与无障碍读屏支持，零额外动画依赖。

<demo vue="../../playground/src/demos/text-animate-demo.vue" />

## 行为说明

- **文本来源**：支持默认插槽文本或 `text` 属性；同时传入时以 `text` 为准。`by="line"` 下支持 `\n` 与插槽中的 `<br />`。
- **拆分粒度**：
  - `word`（默认）：按空白分词，适合英文或带空格分隔的短语。
  - `character`：基于 `Intl.Segmenter` 按字素拆分，天然适配中文与 Emoji 组合字符。
  - `line`：按换行拆分，每行作为独立块级片段错峰入场。
  - `text`：将整段文本作为一个整体入场。
- **时间与错峰**：未传 `stagger` 时，多片段场景会自动按 `duration / 片段数` 计算相邻错峰间隔，使整段文本在可控节奏内完成入场；传入 `stagger` 时则显式控制每段间隔，`duration` 用作单段时长。
- **视口触发**：默认 `startOnView=true`，基于 `IntersectionObserver` 在进入视口时开始动画；`once=false` 会在离开并再次进入视口时重播，设为 `true` 则仅播放一次。
- **无障碍与减少动态偏好**：默认开启 `accessible=true`，会为屏幕阅读器提供完整连续的 `.w-text-animate__sr-only` 文本并将动画片段标记为 `aria-hidden="true"`。入场关键帧仅在 `@media (prefers-reduced-motion: no-preference)` 下启用，减少动态偏好或 SSR 环境下始终直接展示完整可读文本。

```vue
<script setup lang="ts">
import { TextAnimate } from '@wuhu-vue-ui/text-animate'
</script>

<template>
  <TextAnimate animation="blurInUp" by="character" as="h1" :duration="0.6" once>
    让每一次文字出现都富有节奏
  </TextAnimate>
</template>
```

## API

### Props

| 属性           | 类型                                            | 默认值     | 说明                                                                                                                                       |
| -------------- | ----------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `text`         | `string`                                        | —          | 待动画的文本内容；未传时自动提取默认插槽中的纯文本                                                                                         |
| `animation`    | `TextAnimatePreset`                             | `'fadeIn'` | 预设动效：`fadeIn` / `blurIn` / `blurInUp` / `blurInDown` / `slideUp` / `slideDown` / `slideLeft` / `slideRight` / `scaleUp` / `scaleDown` |
| `by`           | `'text' \| 'word' \| 'character' \| 'line'`     | `'word'`   | 文本拆分粒度                                                                                                                               |
| `as`           | `TextAnimateTag`                                | `'p'`      | 根元素 HTML 标签（如 `'h1'`、`'p'`、`'span'`、`'div'`）                                                                                    |
| `delay`        | `number`                                        | `0`        | 动画开始前的初始延迟（秒）                                                                                                                 |
| `duration`     | `number`                                        | `0.3`      | 动画时长（秒）；未指定 `stagger` 时表示多片段的整体错峰跨度                                                                                |
| `stagger`      | `number`                                        | —          | 显式指定相邻片段之间的错峰延迟（秒）                                                                                                       |
| `startOnView`  | `boolean`                                       | `true`     | 是否在进入视口时自动触发动画                                                                                                               |
| `once`         | `boolean`                                       | `false`    | 开启 `startOnView` 时是否仅触发一次                                                                                                        |
| `rootMargin`   | `string`                                        | `'0px'`    | `IntersectionObserver` 的 `rootMargin`                                                                                                     |
| `threshold`    | `number \| number[]`                            | `0`        | `IntersectionObserver` 的 `threshold`                                                                                                      |
| `accessible`   | `boolean`                                       | `true`     | 为读屏器提供连续隐藏文本，并将拆分后的视觉片段标记为 `aria-hidden`                                                                         |
| `easing`       | `string`                                        | —          | 自定义 CSS 缓动函数，覆盖预设默认缓动                                                                                                      |
| `disabled`     | `boolean`                                       | `false`    | 关闭动画并直接以最终态静态展示文本                                                                                                         |
| `segmentClass` | `string \| string[] \| Record<string, boolean>` | —          | 附加到每个动画片段的自定义类名                                                                                                             |
| `segmentStyle` | `CSSProperties`                                 | —          | 附加到每个动画片段的内联样式                                                                                                               |

### Emits

| 事件名     | 参数 | 说明                                             |
| ---------- | ---- | ------------------------------------------------ |
| `start`    | —    | 动画开始播放时触发                               |
| `complete` | —    | 全部片段动画完成时触发（减少动态偏好下立即触发） |

### Slots

| 插槽      | 参数                                                                   | 说明                               |
| --------- | ---------------------------------------------------------------------- | ---------------------------------- |
| `default` | —                                                                      | 文本内容（未传 `text` 属性时读取） |
| `segment` | `{ segment: string; index: number; total: number; by: TextAnimateBy }` | 自定义单个动画片段的内容渲染       |

### 实例方法与属性

| 名称         | 类型                     | 说明                   |
| ------------ | ------------------------ | ---------------------- |
| `replay()`   | `() => void`             | 重新播放当前文本动画   |
| `isActive`   | `Readonly<Ref<boolean>>` | 动画是否处于激活状态   |
| `isComplete` | `Readonly<Ref<boolean>>` | 当前轮次动画是否已完成 |

### CSS 变量

| 变量                             | 默认值                                  | 说明                             |
| -------------------------------- | --------------------------------------- | -------------------------------- |
| `--w-text-animate-duration`      | `300ms`（由 `duration` 计算并内联写入） | 单个片段的动画时长               |
| `--w-text-animate-easing`        | `cubic-bezier(0.22, 1, 0.36, 1)`        | 常规预设缓动曲线                 |
| `--w-text-animate-spring-easing` | `cubic-bezier(0.34, 1.56, 0.64, 1)`     | `scaleUp` 预设弹性缓动曲线       |
| `--w-text-animate-distance`      | `20px`                                  | 滑动与模糊位移预设的初始偏移距离 |
| `--w-text-animate-blur`          | `10px`                                  | `blurIn*` 预设的初始模糊半径     |
| `--w-text-animate-scale-up`      | `0.5`                                   | `scaleUp` 预设的初始缩放比       |
| `--w-text-animate-scale-down`    | `1.5`                                   | `scaleDown` 预设的初始缩放比     |

### 类名

| 类名                          | 说明                                    |
| ----------------------------- | --------------------------------------- |
| `.w-text-animate`             | 根元素                                  |
| `.w-text-animate--<preset>`   | 当前动效预设修饰类（如 `--blur-in-up`） |
| `.w-text-animate.is-waiting`  | 等待进入视口状态                        |
| `.w-text-animate.is-active`   | 已激活播放状态                          |
| `.w-text-animate.is-complete` | 动画完成状态                            |
| `.w-text-animate.is-disabled` | 禁用动画状态                            |
| `.w-text-animate__sr-only`    | 面向屏幕阅读器的完整文本节点            |
| `.w-text-animate__visual`     | 视觉动画片段容器                        |
| `.w-text-animate__segment`    | 单个动画片段                            |
| `.w-text-animate__space`      | 保留排版的空白片段                      |
