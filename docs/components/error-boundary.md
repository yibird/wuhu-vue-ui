# Error Boundary 错误边界

捕获后代组件渲染与生命周期错误，提供默认降级面板、自定义回退插槽、依赖自动重置与错误冒泡控制。

## 默认回退与重试

后代组件抛出错误时展示内置降级面板，点击「重新加载」触发 `@reset` 并重新渲染子内容。

<demo vue="../demos/error-boundary/default.vue" />

## 文案、错误详情与重置按钮

通过 `title`、`description`、`resetText` 自定义默认面板文案；`showDetails` 默认关闭（避免直接向终端用户暴露内部报错），调试时可开启；`showReset` 可隐藏内置重置按钮。

<demo vue="../demos/error-boundary/details.vue" />

## 自定义回退插槽

通过 `#fallback="{ error, info, instance, reset }"` 完全接管降级界面。

<demo vue="../demos/error-boundary/custom.vue" />

## 外部状态自动重置（resetOn）

传入 `resetOn`（例如当前路由或页签值）后，处于错误态时只要该值发生变化就会自动清空错误并恢复渲染；健康态下变化不会产生额外重置。

<demo vue="../demos/error-boundary/reset-on.vue" />

## 错误冒泡与手动重置

默认 `propagate="false"` 仅由当前边界拦截错误；开启 `propagate` 后错误会继续向上层错误边界冒泡。也可以通过模板 `ref` 调用 `reset()` 从外部恢复。

<demo vue="../demos/error-boundary/propagate.vue" />

## API

### Props

| 属性          | 类型      | 默认值                                     | 说明               |
| ------------- | --------- | ------------------------------------------ | ------------------ |
| `title`       | `string`  | `'页面组件运行出错'`                       | 默认回退标题       |
| `description` | `string`  | `'你可以重试，或联系管理员查看错误详情。'` | 默认回退描述       |
| `showDetails` | `boolean` | `false`                                    | 显示原始错误信息   |
| `showReset`   | `boolean` | `true`                                     | 显示重置按钮       |
| `resetText`   | `string`  | `'重新加载'`                               | 重置按钮文字       |
| `propagate`   | `boolean` | `false`                                    | 继续向上传播错误   |
| `resetOn`     | `unknown` | —                                          | 该值变化时自动重置 |

- `resetOn` 以 `deep: true` 监听，推荐传入标量（如 `route.fullPath`、页签 key 或版本号）以减少深度遍历开销。
- 错误边界只能捕获 Vue 渲染、生命周期与同步事件中的错误，无法捕获 `setTimeout` / Promise 等异步回调中的未处理异常。

### Emits

| 事件    | 参数                        | 说明               |
| ------- | --------------------------- | ------------------ |
| `error` | `{ error, info, instance }` | 捕获到后代组件错误 |
| `reset` | —                           | 执行重置后触发     |

### Slots

| 插槽       | 参数                               | 说明           |
| ---------- | ---------------------------------- | -------------- |
| `default`  | —                                  | 正常渲染的内容 |
| `fallback` | `{ error, info, instance, reset }` | 自定义降级界面 |

### 实例成员

| 成员      | 类型                     | 说明                   |
| --------- | ------------------------ | ---------------------- |
| `failed`  | `Readonly<Ref<boolean>>` | 是否处于错误状态       |
| `error`   | `Readonly<Ref<unknown>>` | 捕获的错误             |
| `info`    | `Readonly<Ref<string>>`  | Vue 错误阶段信息       |
| `reset()` | `() => void`             | 清除错误并重新渲染内容 |

### 类名

| 类名                                         | 说明                         |
| -------------------------------------------- | ---------------------------- |
| `.w-error-boundary`                          | 根元素                       |
| `.w-error-boundary__content`                 | 正常内容容器                 |
| `.w-error-boundary__fallback-container`      | 回退区容器（`role="alert"`） |
| `.w-error-boundary__fallback`                | 默认回退面板                 |
| `.w-error-boundary__title` / `__description` | 回退标题与描述               |
| `.w-error-boundary__details`                 | 错误详情                     |
| `.w-error-boundary__reset`                   | 重置按钮                     |
