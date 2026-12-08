# Context Menu 右键菜单

命令式右键菜单：在任意元素上绑定 `contextmenu` 后调用 `open`，由 `items` 数据驱动渲染，内置多级嵌套子菜单、视口边缘自动翻转、键盘导航与焦点管理。

## 基础用法

通过组件 ref 调用 `open(event)`。焦点停留在菜单面板上，菜单项本身不可聚焦；方向键切换当前项并通过 `aria-activedescendant` 播报，`Escape`、选择或 `Tab` 会关闭菜单并恢复焦点。

<demo vue="../demos/context-menu/basic.vue" />

## 嵌套菜单

给动作项配置 `children` 即可渲染任意层级的嵌套子菜单。悬停父项自动展开子菜单，靠近视口右边缘时会自动向左翻转；键盘用户可使用 `ArrowRight` / `Enter` 进入子菜单，`ArrowLeft` 或 `Escape` 逐级返回父菜单。

<demo vue="../demos/context-menu/nested.vue" />

## 动态菜单项

`items` 可以是数组，也可以是 `() => items` 的函数。函数形式在每次打开前调用一次，可在打开前更新组件状态，再据此动态生成菜单项与禁用态。

<demo vue="../demos/context-menu/dynamic.vue" />

## 尺寸预设

通过 `size` 在 `small`、`medium`（默认）、`large` 三种尺寸预设间切换，主菜单与多级子菜单会同步适配内边距、行高与字号。

<demo vue="../demos/context-menu/sizes.vue" />

## 受控打开

传入 `v-model:open` 即可受控控制显示状态；点击按钮时调用 `open(event)`，菜单会在鼠标位置打开。

<demo vue="../demos/context-menu/controlled.vue" />

## 原生菜单回退

`open` 只有在存在可操作项时才会调用 `event.preventDefault()` 并返回 `true`。当 `items` 为空或只包含分隔线时，它返回 `false` 且保留浏览器原生右键菜单，便于宿主自行决定是否阻止默认行为。

```vue
<div @contextmenu="menu?.open($event)">右键区域</div>
```

如果希望始终禁用原生菜单，可在模板中使用 `@contextmenu.prevent`。

:::tip{title="焦点与关闭"}

- `Escape` 在存在展开的子菜单时会优先关闭最深一层子菜单；在根菜单按下 `Escape`、选择动作项或按 `Tab` 会关闭菜单，并在 `restoreFocus` 为 `true` 时恢复打开前的焦点。
- 点击菜单外部、窗口滚动或缩放会关闭菜单，但不会抢回焦点。
- 根菜单或任意层级子菜单内部点击与滚动均不会触发关闭。

:::

## API

### Props

| 属性            | 类型                                             | 默认值     | 说明                                       |
| --------------- | ------------------------------------------------ | ---------- | ------------------------------------------ |
| `items`         | `ContextMenuItem[] \| (() => ContextMenuItem[])` | `[]`       | 菜单项；函数形式每次打开解析一次           |
| `open`          | `boolean`                                        | —          | 受控显隐，支持 `v-model:open`              |
| `size`          | `'large' \| 'medium' \| 'small'`                 | `'medium'` | 菜单尺寸预设（主菜单与子菜单同步生效）     |
| `closeOnSelect` | `boolean`                                        | `true`     | 选择叶子动作项后是否关闭                   |
| `restoreFocus`  | `boolean`                                        | `true`     | `Escape` / 选择 / `Tab` 关闭时是否恢复焦点 |
| `teleportTo`    | `string \| HTMLElement \| false`                 | `'body'`   | Teleport 挂载目标；传 `false` 原地渲染     |
| `classes`       | `ContextMenuClasses`                             | —          | 语义化类名                                 |
| `styles`        | `ContextMenuStyles`                              | —          | 语义化内联样式                             |

### Emits

| 事件          | 参数                        | 说明                   |
| ------------- | --------------------------- | ---------------------- |
| `update:open` | `open: boolean`             | 受控显隐更新           |
| `open`        | `{ x: number; y: number }`  | 打开完成，坐标已 clamp |
| `select`      | `{ item: ContextMenuItem }` | 选择叶子动作项         |
| `close`       | —                           | 菜单关闭               |

### Expose

| 方法          | 返回      | 说明                                   |
| ------------- | --------- | -------------------------------------- |
| `open(event)` | `boolean` | 在鼠标坐标打开；无法打开时保留原生菜单 |
| `close()`     | —         | 关闭菜单及所有已展开子菜单             |
| `focus()`     | —         | 聚焦菜单面板                           |
| `isOpen`      | `boolean` | 只读打开状态                           |

### 菜单项

| 字段       | 类型                  | 说明                                                        |
| ---------- | --------------------- | ----------------------------------------------------------- |
| `type`     | `'item' \| 'divider'` | 菜单项类型，默认 `'item'`（可省略）；`'divider'` 渲染分隔线 |
| `key`      | `string \| number`    | 唯一标识                                                    |
| `label`    | `string`              | 文案                                                        |
| `icon`     | `VNode`               | 前置虚拟节点                                                |
| `suffix`   | `VNode`               | 右侧虚拟节点（如快捷键）                                    |
| `children` | `ContextMenuItem[]`   | 嵌套子菜单项；非空时该项作为子菜单触发器                    |
| `disabled` | `boolean`             | 禁用并跳过键盘导航                                          |
| `danger`   | `boolean`             | 危险操作配色                                                |

### 语义化样式

`classes` / `styles` 支持：`root`、`submenu`、`item`、`icon`、`label`、`suffix`、`arrow`、`divider`。

```vue
<ContextMenu
  :items="items"
  :classes="{ item: 'brand-item', submenu: 'brand-submenu' }"
  :styles="{ root: { minWidth: '200px' } }"
/>
```

### CSS 变量

组件自带亮/暗色独立令牌，不依赖外部主题文件，直接在 `.w-context-menu` 上覆盖即可定制：

| 变量                          | 亮色默认值                  | 暗色默认值                   | 说明                           |
| ----------------------------- | --------------------------- | ---------------------------- | ------------------------------ |
| `--w-context-menu-bg`         | `rgba(255, 255, 255, 0.96)` | `rgba(20, 20, 23, 0.96)`     | 菜单面板背景                   |
| `--w-context-menu-border`     | `rgba(15, 23, 42, 0.09)`    | `rgba(255, 255, 255, 0.1)`   | 边框与通栏分隔线               |
| `--w-context-menu-text`       | `#18181b`                   | `#f4f4f5`                    | 主文本颜色                     |
| `--w-context-menu-text-muted` | `#71717a`                   | `#9898a6`                    | 图标、快捷键与禁用态文本       |
| `--w-context-menu-hover-bg`   | `rgba(24, 24, 27, 0.055)`   | `rgba(255, 255, 255, 0.085)` | 悬停/高亮/展开态背景           |
| `--w-context-menu-danger`     | `#dc2626`                   | `#f87171`                    | 危险项颜色                     |
| `--w-context-menu-radius`     | `10px`                      | `10px`                       | 面板圆角（子项自动取同心圆角） |
| `--w-context-menu-shadow`     | 多层轻阴影                  | 多层暗阴影 + 顶部微高光      | 浮层阴影                       |
| `--w-context-menu-z-index`    | `1000`                      | `1000`                       | 根菜单层级（子菜单逐级递增）   |
