# Resize Container 尺寸监听

基于 `ResizeObserver` 的尺寸监听容器，通过默认插槽与 `resize` 事件提供实时宽高，支持防抖、盒模型选择与手动启停。

## 基础用法

开启 `resize: both` 后拖拽右下角，组件会通过默认插槽 `{ width, height }` 与 `@resize` 事件实时更新尺寸。

<demo vue="../demos/resize-container/drag.vue" />

## 防抖回调

拖动滑块连续改变容器宽度，对比 `debounce="0"` 与 `debounce="300"` 的事件触发频率。

<demo vue="../demos/resize-container/debounce.vue" />

## 观察盒模型

当容器自身存在 `padding` 或 `border` 时，`box="content-box"` 与 `box="border-box"` 会返回不同的尺寸；还支持 `device-pixel-content-box`。

<demo vue="../demos/resize-container/box.vue" />

## 初始触发与实例方法

设置 `:immediate="false"` 关闭挂载时的首次上报；通过模板 `ref` 可随时调用 `getSize()` 同步读取并触发一次事件，或使用 `stop()` / `start()` 控制观察启停。

<demo vue="../demos/resize-container/methods.vue" />

## API

### Props

| 属性        | 类型                                                          | 默认值          | 说明                        |
| ----------- | ------------------------------------------------------------- | --------------- | --------------------------- |
| `box`       | `'content-box' \| 'border-box' \| 'device-pixel-content-box'` | `'content-box'` | ResizeObserver 观察盒模型   |
| `debounce`  | `number`                                                      | `0`             | 事件防抖延迟（ms）          |
| `immediate` | `boolean`                                                     | `true`          | 挂载时立即触发一次 `resize` |

### Emits

| 事件     | 参数                         | 说明                                                                              |
| -------- | ---------------------------- | --------------------------------------------------------------------------------- |
| `resize` | `ResizeContainerResizeEvent` | 尺寸变化时触发，包含 `width`、`height`、`contentRect`、各 box size 与原始 `entry` |

### Slots

| 插槽      | 参数                       | 说明     |
| --------- | -------------------------- | -------- |
| `default` | `{ width, height, entry }` | 容器内容 |

### 实例成员

| 成员        | 类型                                                | 说明                                           |
| ----------- | --------------------------------------------------- | ---------------------------------------------- |
| `width`     | `Readonly<ShallowRef<number>>`                      | 当前测量宽度                                   |
| `height`    | `Readonly<ShallowRef<number>>`                      | 当前测量高度                                   |
| `entry`     | `Readonly<ShallowRef<ResizeObserverEntry \| null>>` | 最近一次观察记录                               |
| `start()`   | `() => void`                                        | 开始观察                                       |
| `stop()`    | `() => void`                                        | 停止观察并清理防抖定时器                       |
| `getSize()` | `() => ResizeContainerSize`                         | 同步返回最新尺寸，并强制触发一次 `resize` 事件 |

- 强制调用 `getSize()` 时即使尺寸未变也会触发 `resize`，返回值与事件参数为同一份对象（此时 `entry` 为 `null`）。

### 类名

| 类名                  | 说明                     |
| --------------------- | ------------------------ |
| `.w-resize-container` | 根元素（`min-width: 0`） |
