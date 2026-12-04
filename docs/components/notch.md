# Notch 灵动岛

固定在视口顶部 / 底部（或内联使用）的胶囊控制栏：点击分组触发按钮，在同一胶囊内展开选项面板。

<demo vue="../../playground/src/demos/notch-demo.vue" />

## 交互与可访问性

- 触发按钮带 `aria-haspopup="listbox"`，面板为 `role="listbox"`，选项为 `role="option"` 并同步 `aria-selected`。
- 面板打开后自动聚焦当前选中项，方向键 / `Home` / `End` 可在选项间移动；`Esc` 关闭并把焦点还给触发按钮。
- 点击面板外部关闭；`closeOnSelect=false` 时选择后保持展开。
- `reveal` 提供从边缘滑入 + 失焦模糊的入场动画，`prefers-reduced-motion` 下自动关闭。
- `fixed=false` 时保持内联布局，便于放进卡片或文档示例；固定模式使用 `offset` 与安全区留白。

## API

### Props

| 属性                 | 类型                           | 默认值                   | 说明                                             |
| -------------------- | ------------------------------ | ------------------------ | ------------------------------------------------ |
| `items`              | `NotchItem[]`                  | —（必填）                | 分组列表                                         |
| `position`           | `'top' \| 'bottom'`            | `'bottom'`               | 固定时的贴边方向                                 |
| `align`              | `'start' \| 'center' \| 'end'` | `'center'`               | 水平对齐                                         |
| `offset`             | `number`                       | `16`                     | 距视口边缘距离（px）                             |
| `showSelectedValue`  | `boolean`                      | `true`                   | 触发按钮显示当前选项文案                         |
| `showDividers`       | `boolean`                      | `true`                   | 分组之间显示虚线分隔                             |
| `closeOnSelect`      | `boolean`                      | `true`                   | 选择后关闭面板                                   |
| `accentColor`        | `string`                       | `var(--w-color-primary)` | 选中项强调色                                     |
| `reveal`             | `boolean`                      | `true`                   | 入场动画                                         |
| `fixed`              | `boolean`                      | `true`                   | 固定到视口边缘                                   |
| `ariaLabel`          | `string`                       | `'快捷控制栏'`           | 控制栏可访问名称                                 |
| `classes` / `styles` | —                              | —                        | `wrapper`、`shell`、`trigger`、`panel`、`option` |

`NotchItem`：`{ id, label, icon?, options, value?, defaultValue?, showValue?, onChange? }`
`NotchOption`：`{ id, label, icon? }`，`icon` 支持文本或 Vue 组件。

### Emits

| 事件     | 参数                                                    | 说明     |
| -------- | ------------------------------------------------------- | -------- |
| `change` | `itemId: string, optionId: string, option: NotchOption` | 选项变化 |

### 实例方法

| 方法           | 类型                       | 说明         |
| -------------- | -------------------------- | ------------ |
| `open(itemId)` | `(itemId: string) => void` | 打开指定分组 |
| `close()`      | `() => void`               | 关闭面板     |
