# Copy 剪贴板

同步或异步读取内容并写入剪贴板，内置成功、失败与加载状态。

## 基础复制

`showIcon` 默认为 `true`，组件只渲染图标，点击图标触发复制。组件不再内置文字标签，可通过 `prefix`、`suffix` 或默认插槽添加内容。

<demo vue="../demos/copy/basic.vue" />

## 异步 text

`text` 是返回字符串的函数，也可以返回 Promise。异步取数期间展示 loading 状态。

<demo vue="../demos/copy/async.vue" />

## 前缀 / 后缀插槽

`prefix`、`suffix` 插槽用于在图标两侧放置静态内容，不暴露复制状态；需要 `copied`、`loading` 等状态时请使用默认插槽。

<demo vue="../demos/copy/slots.vue" />

## 自定义触发器

设置 `showIcon=false` 后，默认插槽会渲染在可聚焦的 `role="button"` 容器中，可以完全接管 UI。插槽暴露 `copied`、`loading`、`error`、`isSupported` 与 `copy`。该容器内部建议只放置文本与图标；如需嵌入链接或按钮，请自行处理其焦点与事件，避免与复制触发产生冲突。

不支持剪贴板时组件不会自动禁用触发区，可通过插槽的 `isSupported` 或 `@copy` 事件自行决定降级行为。

<demo vue="../demos/copy/custom.vue" />

## 禁用状态

`disabled` 会阻止交互，同时保留完整的可访问性信息。

<demo vue="../demos/copy/disabled.vue" />

## API

### Props

| 属性       | 类型                              | 默认值  | 说明                             |
| ---------- | --------------------------------- | ------- | -------------------------------- |
| `text`     | `() => string \| Promise<string>` | —       | 返回要复制的文本，支持同步或异步 |
| `disabled` | `boolean`                         | `false` | 禁用复制                         |
| `duration` | `number`                          | `1800`  | “已复制”状态保持时长（ms）       |
| `showIcon` | `boolean`                         | `true`  | 显示图标；开启时仅图标触发复制   |

### Emits

| 事件      | 参数                   | 说明                                       |
| --------- | ---------------------- | ------------------------------------------ |
| `copy`    | `isSupported: boolean` | 触发复制前调用，暴露当前环境是否支持剪贴板 |
| `success` | `text: string`         | 复制成功                                   |
| `error`   | `error: Error`         | 获取文本或写入剪贴板失败                   |

### Slots

| 插槽      | 参数                                            | 说明                                                                  |
| --------- | ----------------------------------------------- | --------------------------------------------------------------------- |
| `prefix`  | —                                               | 图标左侧内容，不暴露复制状态                                          |
| `suffix`  | —                                               | 图标右侧内容；未提供时回退到默认插槽                                  |
| `default` | `{ copied, loading, error, isSupported, copy }` | `showIcon=true` 时作为图标右侧内容；`showIcon=false` 时作为触发区内容 |

### 实例方法

| 方法          | 类型                           | 说明                       |
| ------------- | ------------------------------ | -------------------------- |
| `copied`      | `Readonly<Ref<boolean>>`       | 是否处于已复制状态         |
| `loading`     | `Readonly<Ref<boolean>>`       | 是否正在获取或写入         |
| `error`       | `Readonly<Ref<Error \| null>>` | 最近一次错误               |
| `isSupported` | `ComputedRef<boolean>`         | 当前环境是否支持剪贴板     |
| `copy()`      | `() => Promise<boolean>`       | 执行复制                   |
| `reset()`     | `() => void`                   | 重置状态并取消进行中的请求 |

### CSS 变量

组件自带亮/暗色独立令牌，不依赖外部主题文件，直接在 `.w-copy` 上覆盖即可定制：

| 变量                   | 亮色默认值 | 暗色默认值 | 说明                     |
| ---------------------- | ---------- | ---------- | ------------------------ |
| `--w-copy-bg`          | `#ffffff`  | `#18181b`  | 文本触发器背景           |
| `--w-copy-bg-hover`    | `#f4f4f5`  | `#27272a`  | 悬浮态背景               |
| `--w-copy-border`      | `#e4e4e7`  | `#3f3f46`  | 文本触发器边框           |
| `--w-copy-color`       | `#52525b`  | `#a1a1aa`  | 默认文字与图标色         |
| `--w-copy-color-hover` | `#18181b`  | `#fafafa`  | 悬浮态文字、图标与焦点色 |
| `--w-copy-success`     | `#059669`  | `#34d399`  | 复制成功反馈色           |
| `--w-copy-radius`      | `6px`      | `6px`      | 触发器圆角               |

### 类名

| 类名                     | 说明                                                                 |
| ------------------------ | -------------------------------------------------------------------- |
| `.w-copy`                | 根容器，配合 `.is-copied` / `.is-loading` / `.is-disabled`           |
| `.w-copy__trigger`       | 复制触发点；图标模式为 `<button>`，非图标模式为 `role="button"` 容器 |
| `.w-copy__trigger--icon` | 图标触发区（无按钮外壳），`showIcon=true` 时使用                     |
| `.w-copy__icon`          | 图标容器                                                             |
| `.w-copy__spinner`       | 加载图标                                                             |

### 导出工具

`copyToClipboard`、`useClipboard`，以及类型 `UseClipboardOptions`、`CopyProps`、`CopySlotProps`。
