# Radial Menu 径向菜单

扇形轮盘式快捷菜单（Radial Menu / Pie Menu），由中心圆盘、主功能扇环与可展开的外层二级子扇环构成，支持右键唤起、内联展示、色板子环、极坐标射线命中、视口边缘防溢出与键盘数字快捷键。

## 基础用法（双层扇环与色板）

通过 `items` 配置主扇区，给需要二级展开的项配置 `children` 即可在悬停时沿当前扇区对称展开外层子环。子项支持 `swatch` 纯色色块与 `checked` 勾选态，中心圆盘会实时显示当前高亮项的提示文案与发光指向弧。

<demo vue="../demos/radial-menu/basic.vue" />

## 右键唤起与快捷键

默认 `trigger="contextmenu"`，包裹任意画布或节点即可在鼠标右键坐标弹出轮盘；打开后支持按 `1`–`9` 数字键、方向键、`Enter` / `Space` 与 `Escape` 操作，同时自动做视口边界夹取。

<demo vue="../demos/radial-menu/context-trigger.vue" />

## 尺寸预设

通过 `size` 在 `small`、`medium`（默认）、`large` 三种尺寸预设间切换，轮盘外径、中心圆盘、二级子扇环与图标字号会按比例同步缩放。

<demo vue="../demos/radial-menu/sizes.vue" />

## 多级菜单（外环 + 下钻）

采用混合多级导航：1→2 级悬停自动展开外层子扇环；若二级项继续包含 `children`（右上角带提示圆点），点击或按 `Enter` 会平滑下钻进入第 3、4 级乃至任意深层，点击中心圆盘或按 `Backspace` 可逐级返回。

<demo vue="../demos/radial-menu/multilevel.vue" />

## API

### Props

| 属性                 | 类型                                   | 默认值          | 说明                                                  |
| -------------------- | -------------------------------------- | --------------- | ----------------------------------------------------- |
| `items`              | `RadialMenuItem[]`                     | —               | 主扇环菜单项（建议 3–8 项）                           |
| `open`               | `boolean`                              | —               | 受控显隐状态，支持 `v-model:open`                     |
| `x`                  | `number`                               | —               | 受控模式下的圆心横坐标（视口像素）                    |
| `y`                  | `number`                               | —               | 受控模式下的圆心纵坐标（视口像素）                    |
| `trigger`            | `'contextmenu' \| 'click' \| 'manual'` | `'contextmenu'` | 包裹默认插槽时的触发方式                              |
| `inline`             | `boolean`                              | `false`         | 是否内联渲染在文档流中（而非固定定位浮层）            |
| `size`               | `'large' \| 'medium' \| 'small'`       | `'medium'`      | 轮盘尺寸预设（同步缩放外径、中心圆盘、子扇环与字号）  |
| `hubSize`            | `number`                               | —               | 自定义中心圆盘直径（px，覆盖 `size` 预设）            |
| `subRingWidth`       | `number`                               | —               | 自定义外层二级子扇环厚度（px，覆盖 `size` 预设）      |
| `gap`                | `number`                               | `4`             | 扇区之间与内外环之间的线性间距（px）                  |
| `cornerRadius`       | `number`                               | `10`            | 扇区四角圆角半径（px）                                |
| `startAngle`         | `number`                               | `-90`           | 第 1 个扇区的中心角度（度，`-90` 为正上方 12 点方向） |
| `defaultActiveKey`   | `string \| number`                     | —               | 初始高亮的主扇区 `key`（常用于 `inline` 展示）        |
| `showShortcuts`      | `boolean`                              | `true`          | 是否显示角标数字快捷键（`1`–`9`）并启用按键触发       |
| `closeOnSelect`      | `boolean`                              | `true`          | 浮层模式下选中叶子项后是否自动关闭                    |
| `defaultTitle`       | `string`                               | `'快捷操作'`    | 无高亮扇区时中心圆盘的主标题                          |
| `defaultDescription` | `string`                               | `'选择一项'`    | 无高亮扇区时中心圆盘的副标题                          |
| `theme`              | `'auto' \| 'light' \| 'dark'`          | `'auto'`        | 主题覆盖，`auto` 跟随应用主题或系统配色               |
| `teleportTo`         | `string \| HTMLElement \| false`       | `'body'`        | 浮层模式下的 Teleport 目标，传 `false` 禁用 Teleport  |

### Emits

| 事件            | 参数                                                                        | 说明                             |
| --------------- | --------------------------------------------------------------------------- | -------------------------------- |
| `update:open`   | `open: boolean`                                                             | 受控显隐更新                     |
| `open`          | `{ x: number; y: number }`                                                  | 菜单打开，坐标已完成视口边界夹取 |
| `close`         | —                                                                           | 菜单关闭                         |
| `select`        | `{ item: RadialMenuItem; parent?: RadialMenuItem; path: RadialMenuItem[] }` | 选中叶子项时触发，含完整层级路径 |
| `active-change` | `{ item: RadialMenuItem \| null; subItem: RadialMenuItem \| null }`         | 当前悬停/高亮项变化时触发        |

### Slots

| 插槽       | 作用域参数                                                                                       | 说明                 |
| ---------- | ------------------------------------------------------------------------------------------------ | -------------------- |
| `default`  | —                                                                                                | 触发区域内容         |
| `hub`      | `{ activeItem, activeSubItem, title, description, canGoBack, depth, breadcrumb, goBack, close }` | 自定义中心圆盘内容   |
| `item`     | `{ item, index, active, hasChildren }`                                                           | 自定义主扇区内容     |
| `sub-item` | `{ item, parent, index, active, hasChildren }`                                                   | 自定义外层子扇区内容 |

### Expose

| 方法                 | 说明                                           |
| -------------------- | ---------------------------------------------- |
| `open(position?)`    | 在指定 `{ x, y }` 或视口中心打开菜单           |
| `openAtEvent(event)` | 在鼠标事件坐标处打开菜单（右键时阻止默认行为） |
| `close()`            | 关闭浮层菜单（内联模式下清空当前激活与下钻）   |
| `goBack()`           | 返回上一层级，已处于根级时返回 `false`         |
| `resetLevel()`       | 立即回到根层级                                 |

### RadialMenuItem

| 字段          | 类型                           | 说明                                         |
| ------------- | ------------------------------ | -------------------------------------------- |
| `key`         | `string \| number`             | 唯一标识                                     |
| `label`       | `string`                       | 扇区与中心圆盘展示文案                       |
| `description` | `string`                       | 悬停时在中心圆盘上方展示的辅助说明           |
| `icon`        | `VNode \| Component \| string` | 扇区图标（支持虚拟节点、组件或文本/Emoji）   |
| `iconColor`   | `string`                       | 非激活态下的图标配色                         |
| `swatch`      | `string`                       | 色块填充色（适合二级色板扇环）               |
| `checked`     | `boolean`                      | 是否在子扇区显示勾选图标                     |
| `shortcut`    | `string`                       | 自定义快捷键角标（主扇环默认按顺序 `1`–`9`） |
| `disabled`    | `boolean`                      | 禁用交互与键盘导航                           |
| `children`    | `RadialMenuItem[]`             | 外层二级子扇环菜单项                         |
| `data`        | `unknown`                      | 透传给 `select` 事件的业务附加数据           |

### CSS 变量

组件自带亮/暗色独立令牌，可直接在 `.w-radial-menu` 上覆盖：

| 变量                           | 暗色默认值                  | 说明               |
| ------------------------------ | --------------------------- | ------------------ |
| `--w-radial-menu-sector-bg`    | `#1e2027`                   | 主扇区默认背景     |
| `--w-radial-menu-active-start` | `#7683ff`                   | 激活扇区渐变起点   |
| `--w-radial-menu-active-end`   | `#5863f5`                   | 激活扇区渐变终点   |
| `--w-radial-menu-active-glow`  | `rgba(102, 114, 255, 0.48)` | 激活扇区发光阴影   |
| `--w-radial-menu-indicator`    | `#c7d2fe`                   | 中心圆盘指向弧颜色 |
| `--w-radial-menu-hub-bg`       | `#15171d`                   | 中心圆盘底色       |
| `--w-radial-menu-text`         | `#e8ecf4`                   | 主文字颜色         |
| `--w-radial-menu-text-muted`   | `rgba(214, 222, 238, 0.56)` | 副标题文字颜色     |
