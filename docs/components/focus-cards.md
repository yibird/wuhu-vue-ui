# Focus Cards 聚焦卡片

图片卡片网格：悬停或键盘聚焦某张卡片时，其余卡片模糊并轻微缩小，当前卡片保持清晰。

<demo vue="../../playground/src/demos/focus-cards-demo.vue" />

## 交互与动效

- 指针进入卡片时记录聚焦索引，其余卡片图片应用 `blur(3px)` 与 `scale(0.98)`。
- 键盘 `Tab` 聚焦卡片同样触发聚焦效果，图片标题始终可见，兼顾可访问性。
- 点击或按 Enter / Space 触发 `select`，可接入灯箱等后续交互。
- 窄屏下网格自动从多列退化为两列 / 单列。

## API

### Props

| 属性                 | 类型               | 默认值       | 说明                               |
| -------------------- | ------------------ | ------------ | ---------------------------------- |
| `cards`              | `FocusCardItem[]`  | —（必填）    | 卡片列表                           |
| `columns`            | `number`           | `3`          | 宽屏列数                           |
| `gap`                | `number`           | `20`         | 网格间距（px）                     |
| `height`             | `string \| number` | `320`        | 卡片高度，数字按 px                |
| `ariaLabel`          | `string`           | `'聚焦卡片'` | 网格的可访问名称                   |
| `classes` / `styles` | —                  | —            | `root`、`card`、`image`、`overlay` |

`FocusCardItem`：`{ id?, title, src, alt? }`。

### Emits

| 事件     | 参数                                 | 说明         |
| -------- | ------------------------------------ | ------------ |
| `select` | `card: FocusCardItem, index: number` | 卡片被激活   |
| `change` | `index: number \| null`              | 聚焦卡片变化 |

### Slots

| 插槽   | 参数                       | 说明             |
| ------ | -------------------------- | ---------------- |
| `card` | `{ card, index, focused }` | 替换默认图片内容 |

### 实例方法

| 方法           | 类型                     | 说明         |
| -------------- | ------------------------ | ------------ |
| `blur()`       | `() => void`             | 清除聚焦状态 |
| `focusedIndex` | `number \| null`（只读） | 当前聚焦索引 |
