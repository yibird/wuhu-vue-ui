# Command Menu 命令面板

模态命令与搜索面板：通过 `v-model:open` 控制显示与隐藏，内置分组搜索、自定义过滤、`SlidingHighlight` 滑动高亮、焦点循环与恢复及 body 滚动锁。

## 基础用法

通过 `v-model:open` 控制面板开关。鼠标悬停或方向键切换命令项时，高亮胶囊通过 `SlidingHighlight` 平滑跟随移动；选择命令后默认关闭面板。

<demo vue="../demos/command-menu/basic.vue" />

## 带图标的菜单项

每个菜单项的 `icon` 字段支持传入 Vue 图标组件（推荐内联 SVG 且使用 `currentColor`，悬浮或激活时会自动跟随文字变亮）或简短字符（如 `#`、`⌘`）。

<demo vue="../demos/command-menu/icons.vue" />

## 自定义头部、列表项与底部

通过 `#header`、`#item`、`#empty`、`#footer` 接管面板框架；`#item` 只替换行内容，外层仍保留滑动高亮、键盘导航与选择行为。

<demo vue="../demos/command-menu/custom.vue" />

## 受控开关与实例方法

`v-model:open` 受控时，实例的 `open()` / `close()` 只发出 `update:open`，由使用方决定是否更新状态；`close` 事件会带上关闭原因（`'escape' | 'backdrop' | 'select' | 'api'`）。

<demo vue="../demos/command-menu/controlled.vue" />

## 自定义搜索（拼音、模糊匹配等）

`filter` 接收菜单项与归一化后的查询词（已 trim 并转小写），返回 `true` 保留该项。下面的示例把全拼写入 `keywords`，并用字符顺序匹配（子序列）实现首字母缩写与宽松模糊搜索，输入 `gzt`、`yhg` 或「设置」都能命中：

<demo vue="../demos/command-menu/filter.vue" />

需要更完整的拼音能力时，可结合 `pinyin-pro` 等库生成全拼与首字母：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { pinyin } from 'pinyin-pro'
import { CommandMenu, type CommandMenuItem } from '@wuhu-vue-ui/command-menu'

const open = ref(false)

function filter(item: CommandMenuItem, query: string) {
  const sources = [item.label, item.description, ...(item.keywords ?? [])].filter(Boolean)
  return sources.some((source) => {
    const full = pinyin(source, { toneType: 'none' }).replaceAll(' ', '').toLowerCase()
    const initials = pinyin(source, { pattern: 'first', toneType: 'none' })
      .replaceAll(' ', '')
      .toLowerCase()
    return source.toLowerCase().includes(query) || full.includes(query) || initials.includes(query)
  })
}
</script>

<template>
  <CommandMenu v-model:open="open" :items="items" :filter="filter" />
</template>
```

## 虚拟化长列表

命令数量达到数百甚至上千条时，设置 `virtual` 开启 `@tanstack/vue-virtual`：分组标题与命令项共享同一虚拟行序列，只渲染可视窗口内的行，筛选、滚动与键盘导航保持可用；键盘高亮会自动滚动到窗口外的目标项。虚拟模式下列表不再使用 SlidingHighlight，高亮背景由行自身状态表达。

<demo vue="../demos/command-menu/virtual.vue" />

## API

### Props

| 属性            | 类型                             | 默认值          | 说明                                                  |
| --------------- | -------------------------------- | --------------- | ----------------------------------------------------- |
| `items`         | `CommandMenuItem[]`              | —（必填）       | 命令列表，组件不会修改原数组                          |
| `open`          | `boolean`                        | —               | 受控可见状态，支持 `v-model:open`                     |
| `value`         | `string \| number`               | —               | 当前选中项 key，支持 `v-model:value`                  |
| `description`   | `string`                         | —               | 仅传给 `header` 插槽，组件不渲染默认头部              |
| `placeholder`   | `string`                         | `'搜索命令...'` | 搜索框占位文本                                        |
| `filterable`    | `boolean`                        | `true`          | 是否随输入过滤                                        |
| `filter`        | `CommandMenuFilter`              | —               | 自定义匹配函数，参数为归一化查询词                    |
| `disabled`      | `boolean`                        | `false`         | 禁用面板、搜索与导航                                  |
| `closeOnSelect` | `boolean`                        | `true`          | 选择命令后是否自动关闭面板                            |
| `width`         | `string \| number`               | `500`           | 面板宽度，数字按 px                                   |
| `height`        | `string \| number`               | —               | 面板高度，数字按 px；默认自适应并由 `max-height` 限制 |
| `maxHeight`     | `string \| number`               | `320`           | 结果列表最大高度，数字按 px                           |
| `virtual`       | `boolean`                        | `false`         | 使用 `@tanstack/vue-virtual` 虚拟化长列表             |
| `zIndex`        | `number \| string`               | `1001`          | 遮罩层层级                                            |
| `teleportTo`    | `string \| HTMLElement \| false` | `'body'`        | Teleport 目标；传 `false` 禁用 Teleport 原地渲染      |
| `classes`       | `CommandMenuClasses`             | —               | 语义化类名，按内部部件注入                            |
| `styles`        | `CommandMenuStyles`              | —               | 语义化内联样式，按内部部件注入                        |

`classes` / `styles` 支持的部件键：`overlay`、`backdrop`、`panel`、`header`、`search`、`input`、`clear`、`list`、`group`、`groupLabel`、`item`、`empty`、`footer`。

启用 `virtual` 后，结果列表由 `@tanstack/vue-virtual` 按可视窗口渲染，适合上千条命令；此时列表容器不再使用 SlidingHighlight，悬停与键盘高亮由行自身的背景状态表达，键盘导航会自动滚动到渲染窗口之外的目标项。

组件设置了 `inheritAttrs: false`，使用方的 `class`、`style`、`data-*` 与 `aria-label` 会落到对话面板 `.w-command-menu__panel`。

### CommandMenuItem

`items` 数组中的每个命令项结构如下：

| 字段          | 类型                  | 必填 | 说明                                             |
| ------------- | --------------------- | ---- | ------------------------------------------------ |
| `key`         | `string \| number`    | 是   | 唯一标识，用于选择、`v-model:value` 与 ARIA 关联 |
| `label`       | `string`              | 是   | 主文本，也是默认搜索来源                         |
| `description` | `string`              | 否   | 副文本，显示在标签下方并参与搜索                 |
| `group`       | `string`              | 否   | 分组名称；相同 `group` 的相邻项会合并渲染        |
| `icon`        | `Component \| string` | 否   | 行首图标，支持 Vue 组件或短字符                  |
| `keywords`    | `string[]`            | 否   | 额外搜索词，可用于别名、拼音、翻译等             |
| `shortcut`    | `string`              | 否   | 右侧快捷键提示，仅展示不绑定按键                 |
| `disabled`    | `boolean`             | 否   | 禁用后仍渲染，但跳过键盘导航与选择               |

自定义过滤函数类型为 `CommandMenuFilter = (item: CommandMenuItem, query: string) => boolean`，`query` 已 trim 并转小写。

### Emits

| 事件           | 参数                                                  | 说明             |
| -------------- | ----------------------------------------------------- | ---------------- |
| `update:open`  | `open: boolean`                                       | 可见状态变化     |
| `update:value` | `key: CommandMenuKey`                                 | 选中项变化       |
| `select`       | `item: CommandMenuItem`                               | 用户选择某一项   |
| `search`       | `value: string`                                       | 搜索文本变化     |
| `open`         | —                                                     | 已完成打开与聚焦 |
| `close`        | `reason: 'escape' \| 'backdrop' \| 'select' \| 'api'` | 面板关闭         |

### Slots

| 插槽     | 参数                                                  | 说明                         |
| -------- | ----------------------------------------------------- | ---------------------------- |
| `header` | `{ description, close }`                              | 可选头部，提供时才渲染该区域 |
| `item`   | `{ item, index, active, selected, disabled, select }` | 自定义命令行内容             |
| `empty`  | `{ query }`                                           | 自定义空结果内容             |
| `footer` | `{ close }`                                           | 自定义底部；默认展示操作提示 |

### 实例方法

| 方法             | 类型                                        | 说明                       |
| ---------------- | ------------------------------------------- | -------------------------- |
| `open()`         | `() => void`                                | 请求打开（受控时仅 emit）  |
| `close(reason?)` | `(reason?: CommandMenuCloseReason) => void` | 请求关闭，默认原因 `api`   |
| `focus()`        | `() => void`                                | 聚焦搜索框，禁用时聚焦面板 |
| `clearSearch()`  | `() => void`                                | 清空搜索文本               |
| `isOpen`         | `boolean`（只读）                           | 当前是否打开               |

### CSS 变量

组件自带亮/暗色独立令牌，不依赖外部主题文件，直接在 `.w-command-menu` 上覆盖即可定制：

| 变量                              | 亮色默认值               | 暗色默认值                 | 说明                       |
| --------------------------------- | ------------------------ | -------------------------- | -------------------------- |
| `--w-command-menu-bg`             | `#ffffff`                | `#141417`                  | 面板背景色                 |
| `--w-command-menu-surface-subtle` | `#f4f4f5`                | `#1d1d22`                  | 快捷键键帽与底部区域背景   |
| `--w-command-menu-backdrop`       | `rgba(15, 23, 42, 0.42)` | `rgba(0, 0, 0, 0.62)`      | 背景遮罩色                 |
| `--w-command-menu-border`         | `rgba(15, 23, 42, 0.09)` | `rgba(255, 255, 255, 0.1)` | 边框与分割线颜色           |
| `--w-command-menu-text`           | `#18181b`                | `#f4f4f5`                  | 主文本颜色                 |
| `--w-command-menu-text-muted`     | `#71717a`                | `#9898a6`                  | 次要文本、占位符与分组标题 |
| `--w-command-menu-accent`         | `#18181b`                | `#f4f4f5`                  | 焦点环色                   |
| `--w-command-menu-radius`         | `14px`                   | `14px`                     | 面板圆角                   |
| `--w-command-menu-shadow`         | 多层阴影                 | 多层暗阴影                 | 面板浮层阴影               |

### 类名

| 类名                                              | 说明                                     |
| ------------------------------------------------- | ---------------------------------------- |
| `.w-command-menu`                                 | Teleport 后的根遮罩层                    |
| `.w-command-menu__backdrop`                       | 背景遮罩                                 |
| `.w-command-menu__panel`                          | 对话面板容器（`role="dialog"`）          |
| `.w-command-menu__header`                         | 可选头部包装                             |
| `.w-command-menu__search` / `__input` / `__clear` | 搜索区、输入框与清除按钮                 |
| `.w-command-menu__list` / `__highlight-pill`      | 集成 `SlidingHighlight` 的列表与滑动胶囊 |
| `.w-command-menu__group` / `__group-label`        | 分组与分组标题                           |
| `.w-command-menu__item` / `__shortcut`            | 命令项与快捷键提示                       |
| `.w-command-menu__empty`                          | 空结果提示                               |
| `.w-command-menu__footer`                         | 底部区域                                 |
