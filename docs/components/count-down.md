# Count Down 倒计时

支持固定时长与目标时间两种模式，基于 `Date.now()` 做漂移校正，提供暂停/重置、自定义格式化、结束态插槽与 `v-model:remaining` 双向绑定。

## 基础用法

传入 `duration`（毫秒）按固定时长倒计时，或传入 `target` 按目标时间实时校正。

<demo vue="../demos/count-down/basic.vue" />

## 手动控制与毫秒精度

关闭 `autoStart` 后由 `start()` / `pause()` / `reset()` 手动控制，并通过 `interval` 调节刷新频率。

<demo vue="../demos/count-down/controls.vue" />

## 自定义格式

`format` 支持模板令牌（`DD` / `HH` / `mm` / `ss` / `SSS`）或自定义函数；也可单独引入 `formatCountdown()` 工具函数。

<demo vue="../demos/count-down/format.vue" />

## 结束文案与插槽

通过 `finish-text` 替换归零后的默认文本，或使用默认插槽与 `#finished` 插槽自由定制展示结构。

<demo vue="../demos/count-down/slots.vue" />

## 双向绑定剩余时间

通过 `v-model:remaining` 将剩余毫秒交给外部状态管理，外部可直接动态加时或重置。

<demo vue="../demos/count-down/v-model.vue" />

## API

### Props

| 属性         | 类型                                            | 默认值       | 说明                               |
| ------------ | ----------------------------------------------- | ------------ | ---------------------------------- |
| `target`     | `Date \| string \| number`                      | —            | 目标时间，优先于 `duration`        |
| `duration`   | `number`                                        | `0`          | 倒计时时长（毫秒）                 |
| `remaining`  | `number`                                        | —            | 剩余毫秒，支持 `v-model:remaining` |
| `autoStart`  | `boolean`                                       | `true`       | 挂载后是否自动开始                 |
| `interval`   | `number`                                        | `1000`       | 刷新间隔（毫秒），≤0 时回退到 1000 |
| `format`     | `string \| ((state: CountDownState) => string)` | `'HH:mm:ss'` | 输出格式                           |
| `finishText` | `string`                                        | —            | 结束后替代默认文本                 |

- **驱动源优先级**：初始值为 `remaining` > `target` > `duration`；同一实例建议只使用其中一个作为驱动源。

### Emits

| 事件               | 参数                    | 说明                     |
| ------------------ | ----------------------- | ------------------------ |
| `update:remaining` | `remaining: number`     | 剩余毫秒变化             |
| `change`           | `state: CountDownState` | 状态变化                 |
| `start`            | —                       | 开始 / 继续              |
| `pause`            | —                       | 暂停                     |
| `reset`            | —                       | 重置                     |
| `finish`           | —                       | 倒计时归零（仅触发一次） |

### Slots

| 插槽       | 参数             | 说明                   |
| ---------- | ---------------- | ---------------------- |
| `default`  | `CountDownState` | 倒计时进行中的内容     |
| `finished` | `CountDownState` | 倒计时结束后的替代内容 |

### 实例成员

| 成员                                                      | 说明            |
| --------------------------------------------------------- | --------------- |
| `remaining`                                               | 剩余毫秒        |
| `running` / `finished`                                    | 运行中 / 已结束 |
| `days` / `hours` / `minutes` / `seconds` / `milliseconds` | 拆分后的时间    |
| `start()` / `pause()` / `reset()`                         | 控制倒计时      |

### 工具函数与类名

- 工具函数：`formatCountdown(remaining, format?)`
- 类名：`.w-count-down`（根元素 `<span>`）、`.is-running`、`.is-finished`
