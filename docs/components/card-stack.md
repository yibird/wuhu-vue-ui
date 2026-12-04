# Card Stack 卡片堆叠

评价卡片叠放成扇面，按间隔自动轮换：最后一张移到最前，其余卡片依次后移、缩小并上移。

<demo vue="../../playground/src/demos/card-stack-demo.vue" />

## 交互与动效

- 每 `interval` 毫秒把最后一张卡片旋转到最前，前后卡片通过 `top` 偏移与 `scale` 缩放形成层叠。
- 悬停或键盘聚焦时自动暂停；移出后继续轮换，避免阅读被打断。
- `prefers-reduced-motion` 下关闭位置与缩放过渡。
- 实例方法 `next()`、`pause()`、`resume()` 可接入自定义控制按钮。

## API

### Props

| 属性                 | 类型               | 默认值       | 说明                             |
| -------------------- | ------------------ | ------------ | -------------------------------- |
| `items`              | `CardStackItem[]`  | —（必填）    | 初始堆叠顺序，最后一张在最前轮换 |
| `offset`             | `number`           | `10`         | 卡片之间的垂直偏移（px）         |
| `scaleFactor`        | `number`           | `0.06`       | 每层卡片的缩放差                 |
| `interval`           | `number`           | `5000`       | 自动轮换间隔（ms）               |
| `width`              | `string \| number` | `384`        | 卡片宽度，数字按 px              |
| `height`             | `string \| number` | `240`        | 卡片高度，数字按 px              |
| `autoplay`           | `boolean`          | `true`       | 是否自动轮换                     |
| `pauseOnHover`       | `boolean`          | `true`       | 悬停 / 聚焦时暂停                |
| `ariaLabel`          | `string`           | `'卡片堆叠'` | 堆叠区域的可访问名称             |
| `classes` / `styles` | —                  | —            | `root`、`card` 语义化样式入口    |

`CardStackItem`：`{ id?, name, designation?, content? }`。

### Emits

| 事件     | 参数                  | 说明         |
| -------- | --------------------- | ------------ |
| `change` | `item: CardStackItem` | 前置卡片变化 |

### Slots

| 插槽   | 参数                      | 说明             |
| ------ | ------------------------- | ---------------- |
| `card` | `{ item, index, active }` | 替换默认卡片内容 |

### 实例方法

| 方法       | 类型         | 说明         |
| ---------- | ------------ | ------------ |
| `next()`   | `() => void` | 立即轮换一张 |
| `pause()`  | `() => void` | 暂停自动轮换 |
| `resume()` | `() => void` | 恢复自动轮换 |
