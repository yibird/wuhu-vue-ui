# Image Accordion 图片手风琴

一排并排的图片面板：指针悬停或键盘聚焦时，当前面板变宽，邻近面板按距离渐变让位。

<demo vue="../../playground/src/demos/image-accordion-demo.vue" />

## 交互与动效

- 悬停某个面板时，它以 `open` 设定的幅度变宽；左右邻居按高斯衰减获得部分扩展，衰减范围由 `reach` 控制。
- `bounce` 越大，宽度过渡的末端回弹越明显；`gap` 同时决定面板间距与圆角（最大 12px）。
- 指针移出整条画廊后全部收起；键盘 `Tab` 聚焦也会展开，方向键 / `Home` / `End` 可在面板间移动焦点。
- 触摸设备上点击面板同样会展开，并触发 `select` 事件。
- 尊重 `prefers-reduced-motion`：偏好减少动态效果时关闭宽度与图片缩放过渡。

## API

### Props

| 属性        | 类型                    | 默认值         | 说明                                        |
| ----------- | ----------------------- | -------------- | ------------------------------------------- |
| `items`     | `ImageAccordionItem[]`  | —（必填）      | 图片列表，按顺序渲染为面板                  |
| `gap`       | `number`                | `8`            | 面板间距（0–20px），同时决定圆角，最大 12px |
| `height`    | `string \| number`      | `300`          | 画廊高度，数字按 px                         |
| `open`      | `number`                | `50`           | 展开面板的额外宽度比例，0–100               |
| `reach`     | `number`                | `35`           | 向邻近面板扩散的范围，0–100                 |
| `bounce`    | `number`                | `10`           | 宽度过渡的回弹强度，0–100                   |
| `ariaLabel` | `string`                | `'图片手风琴'` | 画廊的 `role="group"` 可访问名称            |
| `classes`   | `ImageAccordionClasses` | —              | 语义化类名：`root`、`item`、`image`         |
| `styles`    | `ImageAccordionStyles`  | —              | 语义化内联样式：`root`、`item`、`image`     |

`ImageAccordionItem`：

```ts
interface ImageAccordionItem {
  src: string
  alt?: string
}
```

### Emits

| 事件     | 参数                                      | 说明                        |
| -------- | ----------------------------------------- | --------------------------- |
| `select` | `item: ImageAccordionItem, index: number` | 面板被点击时触发            |
| `change` | `index: number \| null`                   | 展开面板变化，收起为 `null` |

### Slots

| 插槽   | 参数                      | 说明             |
| ------ | ------------------------- | ---------------- |
| `item` | `{ item, index, active }` | 替换默认图片内容 |

### 实例方法

| 方法          | 类型                     | 说明             |
| ------------- | ------------------------ | ---------------- |
| `collapse`    | `() => void`             | 立即收起当前面板 |
| `activeIndex` | `number \| null`（只读） | 当前展开的面板   |

### 类名

| 类名                        | 说明                     |
| --------------------------- | ------------------------ |
| `.w-image-accordion`        | 根容器（`role="group"`） |
| `.w-image-accordion__item`  | 每个图片面板按钮         |
| `.w-image-accordion__image` | 默认渲染的图片           |

面板展开时额外带有 `is-active` 类，可通过 CSS 追加自定效果。
