# Time 相对时间

基于 `Intl.RelativeTimeFormat` 的自动刷新相对时间组件，支持过去/未来时间、本地化配置、自定义格式、默认插槽与组合式函数。

## 基础用法

支持 `Date`、时间戳与 ISO 字符串，自动区分过去与未来时间；传入空值或无效日期时渲染 `empty-text`（默认 `--`）。

<demo vue="../demos/time/relative.vue" />

## 本地化与格式风格

通过 `locale`、`numeric`（`auto` 会输出「昨天」等自然语，`always` 固定输出数字）与 `format-style`（`long` / `short` / `narrow`）控制输出格式。

<demo vue="../demos/time/locale.vue" />

## 自定义格式与悬停提示

使用 `formatter` 完全接管显示文案；通过 `title-format` 定制鼠标悬停时的原生 `title` 绝对时间，或设置 `:show-title="false"` 关闭。

<demo vue="../demos/time/custom.vue" />

## 自动刷新与默认插槽

通过 `refresh-interval` 控制自动刷新间隔（默认 `30000ms`，设为 `0` 关闭，同间隔实例共享同一个时钟）；默认插槽提供 `{ relative, title, refresh }` 便于自定义展示与手动刷新。

<demo vue="../demos/time/refresh.vue" />

## 组合式函数与工具函数

非组件场景可直接调用 `useRelativeTime()`（支持 `refresh()` 与 `stop()`）或纯函数 `formatRelativeTime()`。

<demo vue="../demos/time/composable.vue" />

## API

### Props

| 属性              | 类型                                            | 默认值    | 说明                         |
| ----------------- | ----------------------------------------------- | --------- | ---------------------------- |
| `time`            | `Date \| string \| number \| null \| undefined` | —         | 要显示的日期                 |
| `locale`          | `string`                                        | `'zh-CN'` | BCP 47 语言区域              |
| `numeric`         | `'always' \| 'auto'`                            | `'auto'`  | 相对时间数字模式             |
| `formatStyle`     | `'long' \| 'short' \| 'narrow'`                 | `'long'`  | 相对时间格式长度             |
| `refreshInterval` | `number`                                        | `30000`   | 自动刷新间隔（ms），`0` 关闭 |
| `now`             | `TimeInput \| (() => TimeInput)`                | —         | 覆盖“当前时间”来源           |
| `showTitle`       | `boolean`                                       | `true`    | 在 `title` 中显示绝对时间    |
| `titleFormat`     | `Intl.DateTimeFormatOptions`                    | —         | `title` 绝对时间的格式化选项 |
| `emptyText`       | `string`                                        | `'--'`    | 无效 / 缺失日期时的文本      |
| `formatter`       | `(date, now, locale) => string`                 | —         | 完全自定义相对时间格式       |

### Emits

| 事件      | 参数        | 说明                           |
| --------- | ----------- | ------------------------------ |
| `refresh` | `now: Date` | 每次刷新（含定时器触发）后触发 |

### Slots

| 插槽      | 参数                                                | 说明           |
| --------- | --------------------------------------------------- | -------------- |
| `default` | `{ relative, date, now, title, datetime, refresh }` | 自定义显示内容 |

### 实例成员与导出工具

| 名称                                               | 说明                                         |
| -------------------------------------------------- | -------------------------------------------- |
| `date` / `relative` / `refresh()`                  | 组件实例暴露的解析日期、格式化文本与刷新方法 |
| `useRelativeTime(options)`                         | 响应式相对时间 composable（含 `stop()`）     |
| `formatRelativeTime` / `formatDateTime` / `toDate` | 可独立使用的纯工具函数                       |
| `.w-time` / `.w-time.is-empty`                     | 组件根元素与空值状态类名                     |
