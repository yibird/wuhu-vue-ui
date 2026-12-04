# Lazy Container 懒加载容器

基于 `IntersectionObserver` 的懒渲染容器：内容首次进入视口后挂载并保持存在，持续上报进入与离开状态。

## 基础用法

指定滚动容器 `root`（默认 `null` 表示浏览器视口），监听 `enter` / `leave` 事件。内容首次进入视口后渲染默认插槽，离开后仍保持挂载。

<demo vue="../demos/lazy-container/viewport.vue" />

## 自定义占位

在内容首次进入视口前渲染 `#placeholder` 插槽（例如骨架屏）。未提供时组件会自动渲染一个最小高度为 `48px`（`--w-lazy-container-placeholder-height`）的默认占位元素，避免零高度目标无法触发观察。

<demo vue="../demos/lazy-container/placeholder.vue" />

## 一次性观察（once）

开启 `once` 后，目标首次进入视口即自动断开观察，不再触发后续 `leave` 与 `enter`，适合一次性曝光埋点或首屏懒渲染。

<demo vue="../demos/lazy-container/once.vue" />

## 提前加载与可见阈值

通过 `rootMargin` 扩展观察边界实现提前加载，或通过 `threshold` 设定元素露出比例达到指定阈值后才触发。

<demo vue="../demos/lazy-container/threshold.vue" />

## 手动控制观察

通过模板 `ref` 调用 `disconnect()` 停止监听、`observe()` 重新开始监听。

<demo vue="../demos/lazy-container/methods.vue" />

## API

### Props

| 属性         | 类型                          | 默认值  | 说明                              |
| ------------ | ----------------------------- | ------- | --------------------------------- |
| `root`       | `Element \| Document \| null` | `null`  | 滚动祖先或文档视口                |
| `rootMargin` | `string`                      | `'0px'` | IntersectionObserver 视口外扩边距 |
| `threshold`  | `number \| number[]`          | `0`     | 可见性阈值（`0`–`1` 或数组）      |
| `once`       | `boolean`                     | `false` | 首次进入后自动断开观察            |

- `root`、`rootMargin` 或 `threshold` 变化时会重建观察器；重建或手动调用 `observe()` 会将 `isVisible` 重置为 `false`（不派发 `leave` / `change`），已渲染内容保持挂载。

### Emits

| 事件     | 参数                        | 说明             |
| -------- | --------------------------- | ---------------- |
| `enter`  | `{ isIntersecting, entry }` | 由不可见变为可见 |
| `leave`  | `{ isIntersecting, entry }` | 由可见变为不可见 |
| `change` | `{ isIntersecting, entry }` | 可见性发生变化   |

### Slots

| 插槽          | 参数                               | 说明               |
| ------------- | ---------------------------------- | ------------------ |
| `default`     | `{ isVisible, hasEntered, entry }` | 容器内容           |
| `placeholder` | `{ isVisible, hasEntered, entry }` | 首次进入前占位内容 |

### 实例成员

| 成员           | 类型                                                      | 说明             |
| -------------- | --------------------------------------------------------- | ---------------- |
| `isVisible`    | `Readonly<Ref<boolean>>`                                  | 当前是否可见     |
| `hasEntered`   | `Readonly<Ref<boolean>>`                                  | 是否曾经进入视口 |
| `entry`        | `Readonly<ShallowRef<IntersectionObserverEntry \| null>>` | 最近一次观察记录 |
| `observe()`    | `() => void`                                              | 重新开始观察     |
| `disconnect()` | `() => void`                                              | 断开观察         |

### CSS 变量与类名

| 名称                                    | 说明                              |
| --------------------------------------- | --------------------------------- |
| `--w-lazy-container-placeholder-height` | 默认占位最小高度，默认 `48px`     |
| `.w-lazy-container`                     | 根元素                            |
| `.w-lazy-container__placeholder`        | 未提供 `placeholder` 时的占位节点 |
