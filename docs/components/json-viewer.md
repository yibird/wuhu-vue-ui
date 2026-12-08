# JSON Viewer JSON 查看器

零外部重依赖的高性能只读 JSON 树形查看器，内置搜索定位、层级折叠、路径面包屑、虚拟滚动、一键复制及亮 / 暗双模式。

## 基础用法

`value` 支持对象、数组、原始值或 JSON 字符串；默认 `theme="auto"` 自动适配宿主主题与系统深色模式，也可在右上角工具栏一键切换亮 / 暗色，点击节点支持方向键导航与底部路径面包屑联动。

<demo vue="../demos/json-viewer/basic.vue" />

## 主题与容器尺寸

通过 `theme` 支持 `'auto'`、`'light'`、`'dark'` 以及兼容别名 `'vs'` / `'vs-dark'`，配合 `v-model:theme` 可与外部状态双向同步；`width` 与 `height` 支持 CSS 长度字符串或像素数值。

<demo vue="../demos/json-viewer/themes.vue" />

## 展开层级、缩进与格式选项

通过 `expandDepth`、`indent`、`sortKeys`、`quotedKeys` 与 `showLineNumbers` 灵活控制初始展开深度、缩进宽度、键名排序、引号风格与行号展示。

<demo vue="../demos/json-viewer/display-options.vue" />

## 工具栏与界面元素控制

通过 `showToolbar`、`showStatusBar`、`searchable`、`copyable` 与 `showThemeToggle` 按需裁剪界面元素，可一键切换完整工具栏、极简阅读或无边框内嵌展示。

<demo vue="../demos/json-viewer/toolbar-and-chrome.vue" />

## 长字符串截断与自动折行

`maxStringLength` 控制超长字符串的折叠阈值（默认 `160`，设为 `0` 关闭截断），截断行末尾提供按需展开 / 收起按钮；开启 `wordWrap` 可让长文本在容器宽度内自动换行。

<demo vue="../demos/json-viewer/long-text.vue" />

## 特殊数据、纯文本回退与空状态

自动解析 JSON 字符串；遇到非法 JSON 文本时自动降级为纯文本行视图；循环引用安全渲染为 `"[Circular]"` 并兼容 `BigInt`。当 `value` 为 `undefined` 或空白字符串时显示空状态，可通过 `emptyText` 或 `#empty` 插槽自定义。

<demo vue="../demos/json-viewer/value-types.vue" />

## 自定义工具栏

使用 `#toolbar` 作用域插槽完全替换顶部工具栏，插槽参数提供当前主题、节点数、搜索匹配信息以及展开、折叠、切主题、复制等操作函数。

<demo vue="../demos/json-viewer/custom-toolbar.vue" />

## 语义化类名与样式

通过 `classes` 与 `styles` 按部件精准注入类名和内联样式（如通过 `styles.body` 调整字号、通过 `styles.root` 覆盖 `--w-json-viewer-*` 令牌，或为 `toolbar` / `search` / `status` 定制外观）；内容区域字号调整后行高与虚拟滚动会自动同步适配。

<demo vue="../demos/json-viewer/custom-style.vue" />

## 事件监听与实例方法

监听 `select`、`toggle`、`copy`、`update:theme` 事件，并通过模板 `ref` 调用 `expandAll`、`collapseAll`、`togglePath`、`search`、`nextMatch`、`prevMatch`、`copy`、`toggleTheme`、`focus`、`getFormattedValue` 等实例方法。

<demo vue="../demos/json-viewer/events-and-methods.vue" />

## 大数据集与虚拟滚动

展开行数超过阈值时自动启用虚拟滚动，1,000 条嵌套记录（7,000+ 行）依然可以流畅滚动、全局搜索与快速定位。

<demo vue="../demos/json-viewer/advanced.vue" />

## API

### Props

| 属性              | 类型                                               | 默认值             | 说明                                                             |
| ----------------- | -------------------------------------------------- | ------------------ | ---------------------------------------------------------------- |
| `value`           | `unknown`                                          | —（必填）          | JSON 值或 JSON 字符串                                            |
| `height`          | `string \| number`                                 | `'320px'`          | 容器高度，数字按像素处理                                         |
| `width`           | `string \| number`                                 | `'100%'`           | 容器宽度，数字按像素处理                                         |
| `theme`           | `'auto' \| 'light' \| 'dark' \| 'vs' \| 'vs-dark'` | `'auto'`           | 颜色主题；`auto` 跟随宿主与系统偏好，`vs`/`vs-dark` 作为兼容别名 |
| `indent`          | `number`                                           | `2`                | 缩进空格数，范围 0–10（同时影响格式化输出与视觉缩进）            |
| `expandDepth`     | `number`                                           | `3`                | 初始展开层级；`0` 折叠根节点，`Infinity` 全部展开                |
| `showToolbar`     | `boolean`                                          | `true`             | 是否显示顶部工具栏                                               |
| `showStatusBar`   | `boolean`                                          | `true`             | 是否显示底部路径面包屑与统计栏                                   |
| `showLineNumbers` | `boolean`                                          | `true`             | 是否显示左侧行号                                                 |
| `copyable`        | `boolean`                                          | `true`             | 是否显示全局复制与行悬停复制值 / 路径按钮                        |
| `searchable`      | `boolean`                                          | `true`             | 是否在工具栏显示搜索输入框（树内支持 `Ctrl/Cmd + F` 聚焦）       |
| `showThemeToggle` | `boolean`                                          | `true`             | 是否在工具栏显示亮 / 暗模式切换按钮                              |
| `sortKeys`        | `boolean`                                          | `false`            | 是否按字母顺序排列对象键名                                       |
| `wordWrap`        | `boolean`                                          | `false`            | 是否开启长行折行                                                 |
| `quotedKeys`      | `boolean`                                          | `true`             | 对象键名是否带双引号                                             |
| `maxStringLength` | `number`                                           | `160`              | 超长字符串折叠阈值，设为 `0` 关闭截断                            |
| `emptyText`       | `string`                                           | `'暂无 JSON 数据'` | 空值时的提示文案                                                 |
| `classes`         | `JsonViewerClasses`                                | —                  | 语义化类名，按部件注入                                           |
| `styles`          | `JsonViewerStyles`                                 | —                  | 语义化内联样式，按部件注入                                       |

### 语义化类名与样式

`classes` / `styles` 支持按部件注入：`root`、`toolbar`、`search`、`searchInput`、`actions`、`body`、`row`、`gutter`、`content`、`status`、`breadcrumbs`、`stats`、`empty`。

```vue
<JsonViewer
  :value="data"
  :classes="{ root: 'my-viewer', toolbar: 'my-toolbar' }"
  :styles="{ body: { fontSize: '16px' }, search: { borderRadius: '999px' } }"
/>
```

### Slots

| 插槽      | 参数                                                                                                   | 说明         |
| --------- | ------------------------------------------------------------------------------------------------------ | ------------ |
| `toolbar` | `{ theme, query, matchCount, activeMatchIndex, nodeCount, expandAll, collapseAll, toggleTheme, copy }` | 自定义工具栏 |
| `empty`   | —                                                                                                      | 自定义空状态 |

### 事件

| 事件           | 参数                                  | 说明               |
| -------------- | ------------------------------------- | ------------------ |
| `update:theme` | `(theme: 'light' \| 'dark')`          | 切换主题时触发     |
| `select`       | `({ path, key, value, type, depth })` | 点击或键盘选中节点 |
| `copy`         | `({ text, path })`                    | 复制值或路径成功   |
| `toggle`       | `({ path, expanded })`                | 展开或折叠节点     |

### 实例方法

- `expandAll(depth?)` / `collapseAll(depth?)` / `togglePath(path)`：控制节点展开与折叠。
- `search(query)` / `nextMatch()` / `prevMatch()`：编程式搜索与匹配跳转。
- `copy(path?)`：复制完整 JSON 或指定 JSONPath 对应的值。
- `setTheme(theme)` / `toggleTheme()`：切换亮 / 暗模式。
- `focus()` / `getFormattedValue()` / `getValue()`：聚焦树容器与获取格式化后的 JSON 文本。
- 工具函数 `formatJsonValue(value, indent)` 从 `@wuhu-vue-ui/json-viewer` 导出，可在非组件场景复用。
