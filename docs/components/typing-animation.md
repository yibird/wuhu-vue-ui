# Typing Animation 打字动画

逐字打字与回删动画组件，参考 Magic UI 动效设计，支持单句 / 多词循环、三种光标样式、视口触发、播放控制与无障碍降级。

<demo vue="../../playground/src/demos/typing-animation-demo.vue" />

## 行为说明

- **三种内容输入**：优先读取非空 `words`，其次读取 `text`；当两者都未传入时，自动提取默认插槽中的纯文本作为动画内容。
- **Grapheme 拆分**：内置 `Intl.Segmenter`（降级到 `Array.from`）按视觉字符簇拆分，Emoji 与组合字符不会出现半截乱码。
- **光标样式**：支持 `line`（竖线）、`block`（实心块）、`underscore`（下划线）三种编辑器风格光标，也可通过 `#cursor` 插槽自定义。
- **视口触发**：默认 `startOnView=true`，基于 `IntersectionObserver` 在组件进入视口后一次性触发，避免首屏外的动画提前跑完。
- **减少动态效果**：`prefers-reduced-motion: reduce` 下直接展示静态文本并关闭光标闪烁。

```vue
<script setup lang="ts">
import { TypingAnimation } from '@wuhu-vue-ui/typing-animation'
</script>

<template>
  <TypingAnimation
    as="h1"
    :words="['Design.', 'Develop.', 'Deploy.']"
    :type-speed="80"
    :delete-speed="40"
    :pause-delay="1200"
    cursor-style="block"
    loop
  />
</template>
```

## API

### Props

| 属性                   | 类型                                | 默认值                 | 说明                                                       |
| ---------------------- | ----------------------------------- | ---------------------- | ---------------------------------------------------------- |
| `text`                 | `string`                            | —                      | 单句动画文本（`words` 非空时被忽略）                       |
| `words`                | `string[]`                          | —                      | 按顺序打字与回删的字符串列表                               |
| `as`                   | `string`                            | `'span'`               | 根节点渲染的 HTML 标签名（如 `'h1'`、`'p'`、`'div'`）      |
| `duration`             | `number`                            | `100`                  | 基础打字间隔（ms / 字符）                                  |
| `typeSpeed`            | `number`                            | —（回退到 `duration`） | 显式指定打字间隔（ms / 字符），优先于 `duration`           |
| `deleteSpeed`          | `number`                            | —（打字速度的一半）    | 回删间隔（ms / 字符）                                      |
| `delay`                | `number`                            | `0`                    | 首次开始打字前的延迟（ms）                                 |
| `pauseDelay`           | `number`                            | `1000`                 | 单词打完后、开始回删前的停顿时间（ms）                     |
| `loop`                 | `boolean`                           | `false`                | 是否循环打字与回删                                         |
| `startOnView`          | `boolean`                           | `true`                 | 是否在组件进入视口后才开始动画                             |
| `viewportMargin`       | `string`                            | `'0px'`                | `startOnView` 使用的 `IntersectionObserver` `rootMargin`   |
| `showCursor`           | `boolean`                           | `true`                 | 是否显示光标                                               |
| `blinkCursor`          | `boolean`                           | `true`                 | 是否启用光标闪烁动画                                       |
| `cursorStyle`          | `'line' \| 'block' \| 'underscore'` | `'line'`               | 光标视觉样式                                               |
| `hideCursorOnComplete` | `boolean`                           | `false`                | 非循环动画完成后是否隐藏光标                               |
| `paused`               | `boolean`                           | `false`                | 是否暂停动画                                               |
| `ariaLive`             | `'off' \| 'polite' \| 'assertive'`  | —                      | 可选的实时区域播报策略，默认不开启以避免高频打字打断读屏器 |
| `classes`              | `TypingAnimationClasses`            | —                      | 各语义化区域（`root` / `text` / `cursor`）的自定义类名     |
| `styles`               | `TypingAnimationStyles`             | —                      | 各语义化区域（`root` / `text` / `cursor`）的自定义内联样式 |

### Emits

| 事件            | 参数                              | 说明                                                                      |
| --------------- | --------------------------------- | ------------------------------------------------------------------------- |
| `start`         | —                                 | 动画实际开始打字时触发                                                    |
| `word-complete` | `{ word: string; index: number }` | 单个词打字完成时触发                                                      |
| `word-change`   | `{ word: string; index: number }` | 回删完成并切换到下一个词时触发                                            |
| `complete`      | —                                 | 非循环序列全部完成时触发                                                  |
| `phase-change`  | `TypingAnimationPhase`            | 阶段切换时触发（`idle` / `typing` / `pausing` / `deleting` / `complete`） |

### Slots

| 插槽      | 参数                       | 说明                                                               |
| --------- | -------------------------- | ------------------------------------------------------------------ |
| `default` | `TypingAnimationSlotProps` | 传入 `text` / `words` 时用于自定义渲染；未传时其纯文本作为动画内容 |
| `cursor`  | `TypingAnimationSlotProps` | 自定义光标内容                                                     |

### 实例方法

| 成员          | 类型                                  | 说明                    |
| ------------- | ------------------------------------- | ----------------------- |
| `displayText` | `Readonly<Ref<string>>`               | 当前展示的已输入文本    |
| `wordIndex`   | `Readonly<Ref<number>>`               | 当前词索引（从 0 开始） |
| `phase`       | `Readonly<Ref<TypingAnimationPhase>>` | 当前阶段                |
| `isComplete`  | `ComputedRef<boolean>`                | 非循环序列是否已完成    |
| `isPaused`    | `Readonly<Ref<boolean>>`              | 当前是否处于暂停状态    |
| `start`       | `() => void`                          | 立即开始或继续动画      |
| `pause`       | `() => void`                          | 在当前字符处暂停        |
| `resume`      | `() => void`                          | 从暂停处继续            |
| `restart`     | `() => void`                          | 重置并从头重播          |

### CSS 变量

| 变量                                         | 默认值         | 说明            |
| -------------------------------------------- | -------------- | --------------- |
| `--w-typing-animation-cursor-color`          | `currentColor` | 光标颜色        |
| `--w-typing-animation-cursor-gap`            | `0.08em`       | 光标与文本间距  |
| `--w-typing-animation-cursor-width`          | `0.1em`        | 竖线光标宽度    |
| `--w-typing-animation-cursor-height`         | `1.05em`       | 竖线/块光标高度 |
| `--w-typing-animation-cursor-radius`         | `1px`          | 光标圆角        |
| `--w-typing-animation-cursor-blink-duration` | `1.06s`        | 光标闪烁周期    |

### 类名

| 类名                                      | 说明               |
| ----------------------------------------- | ------------------ |
| `.w-typing-animation`                     | 根元素             |
| `.w-typing-animation__text`               | 文本容器           |
| `.w-typing-animation__cursor`             | 光标元素           |
| `.w-typing-animation__cursor--line`       | 竖线光标样式       |
| `.w-typing-animation__cursor--block`      | 实心块光标样式     |
| `.w-typing-animation__cursor--underscore` | 下划线光标样式     |
| `.w-typing-animation__cursor--custom`     | 自定义插槽光标容器 |
| `.w-typing-animation__cursor.is-blinking` | 光标闪烁状态       |

### 导出

组件 `TypingAnimation`、组合式函数 `useTypingAnimation`，以及类型 `TypingAnimationProps`、`TypingAnimationCursorStyle`、`TypingAnimationPhase`、`TypingAnimationWordPayload`、`TypingAnimationClasses`、`TypingAnimationStyles`、`TypingAnimationClassValue`、`TypingAnimationSlotProps`、`TypingAnimationExpose`、`UseTypingAnimationOptions`、`UseTypingAnimationReturn`。
