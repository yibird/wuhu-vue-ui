# Notch 灵动岛

固定在视口顶部 / 底部（或内联使用）的胶囊控制栏：点击分组触发按钮，在同一胶囊内展开选项面板。

<demo vue="../../playground/src/demos/notch-demo.vue" />

## API

### Props

| 属性                 | 类型                           | 默认值                   | 说明                                                       |
| -------------------- | ------------------------------ | ------------------------ | ---------------------------------------------------------- |
| `items`              | `NotchItem[]`                  | —（必填）                | 分组列表                                                   |
| `position`           | `'top' \| 'bottom'`            | `'bottom'`               | 固定贴边方向；内联时决定展开方向（bottom 向上 / top 向下） |
| `align`              | `'start' \| 'center' \| 'end'` | `'center'`               | 水平对齐                                                   |
| `offset`             | `number`                       | `16`                     | 距视口边缘距离（px）                                       |
| `showSelectedValue`  | `boolean`                      | `true`                   | 触发按钮显示当前选项文案                                   |
| `showDividers`       | `boolean`                      | `true`                   | 分组之间显示实线分隔                                       |
| `closeOnSelect`      | `boolean`                      | `true`                   | 选择后关闭面板                                             |
| `accentColor`        | `string`                       | `var(--w-color-primary)` | 选中项指示点颜色（选中背景为中性色、无边框）               |
| `reveal`             | `boolean`                      | `true`                   | 入场动画                                                   |
| `fixed`              | `boolean`                      | `true`                   | 固定到视口边缘                                             |
| `classes` / `styles` | —                              | —                        | `wrapper`、`shell`、`trigger`、`panel`、`option`           |

### NotchItem

| 字段           | 类型                                              | 说明                                                 |
| -------------- | ------------------------------------------------- | ---------------------------------------------------- |
| `id`           | `string`                                          | 分组唯一标识（必填）                                 |
| `label`        | `string`                                          | 触发按钮文案（必填）                                 |
| `icon`         | `string \| Component`                             | 前置图标，支持文本 / Emoji 或 Vue 组件               |
| `options`      | `NotchOption[]`                                   | 展开后展示的选项列表（必填）                         |
| `value`        | `string`                                          | 受控选中项 `id`                                      |
| `defaultValue` | `string`                                          | 非受控初始选中项 `id`，默认取第一项                  |
| `showValue`    | `boolean`                                         | 覆盖 `showSelectedValue`，控制该分组是否显示选中文案 |
| `onChange`     | `(optionId: string, option: NotchOption) => void` | 选中项变化时的分组级回调                             |

### NotchOption

| 字段    | 类型                  | 说明                                   |
| ------- | --------------------- | -------------------------------------- |
| `id`    | `string`              | 选项唯一标识（必填）                   |
| `label` | `string`              | 选项文案（必填）                       |
| `icon`  | `string \| Component` | 前置图标，支持文本 / Emoji 或 Vue 组件 |

### Emits

| 事件     | 参数                                                    | 说明     |
| -------- | ------------------------------------------------------- | -------- |
| `change` | `itemId: string, optionId: string, option: NotchOption` | 选项变化 |

### 实例方法

| 方法           | 类型                       | 说明         |
| -------------- | -------------------------- | ------------ |
| `open(itemId)` | `(itemId: string) => void` | 打开指定分组 |
| `close()`      | `() => void`               | 关闭面板     |
