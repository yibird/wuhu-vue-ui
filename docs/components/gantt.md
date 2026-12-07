# Gantt 甘特图

层级任务、依赖连线、进度、里程碑与日 / 周 / 月视图，支持拖拽排期。

## 基础用法

只需传入 `tasks` 即可渲染；未指定 `startDate` / `endDate` 时会根据任务自动推导时间范围。

<demo vue="../demos/gantt/basic.vue" />

## 完整交互

层级任务、依赖箭头、进度与里程碑；拖动任务条或两端即可调整排期。

<demo vue="../demos/gantt/interactive.vue" />

## 点击任务查看详情

监听 `task-click` 获取被点击的任务，并把任务数据渲染到右侧详情面板。

<demo vue="../demos/gantt/task-panel.vue" />

## 右键菜单

在任务行或任务条上点击右键打开菜单。`contextMenuItems` 支持静态数组或按任务动态生成；选择后触发 `context-menu-select`，也可以用 `#context-menu` 插槽完全自定义菜单内容。菜单会 Teleport 到 `body`，避免祖先元素的 `transform` 裁切。

<demo vue="../demos/gantt/context-menu.vue" />

## 键盘可达性

任务条采用 roving tabindex：只有当前（或首个）任务条可通过 Tab 聚焦，避免长列表产生大量 Tab 停靠点。聚焦后可用 `ArrowUp` / `ArrowDown` 切换任务行，`Home` / `End` 跳到首尾，`ArrowLeft` / `ArrowRight` 移动排期（配合 Shift/Alt 调整起止），`Enter` / `Space` 选中任务。

## 只读月视图

`readonly` 关闭拖拽与缩放，适合汇报与只读大屏。

<demo vue="../demos/gantt/readonly.vue" />

## 性能边界

`maxRangeDays` 默认 `730` 天（约 2 年），自动推导或显式传入的超大范围会被截断到该上限。组件已对任务行与日期列做虚拟化，只渲染可视区域和少量 overscan；但超大范围仍建议切换到 `week` / `month` 视图，或缩小 `startDate` / `endDate`，避免生成过多日期与表格列。

## 自定义任务配色

每条任务均支持通过 `color` 自定义任务条背景纯色，组件会自动计算高对比度文字色与进度叠加色；需要精细控制时也可传入 `textColor` 与 `progressColor`。任务组设置了 `color` 时，未单独指定颜色的子任务会自动继承。

```ts
const tasks: GanttTask[] = [
  {
    id: 'design',
    name: '需求设计',
    start: '2026-11-02',
    end: '2026-11-06',
    progress: 100,
    color: '#5a54f9',
  },
  {
    id: 'dev',
    name: '功能开发',
    start: '2026-11-05',
    end: '2026-11-14',
    progress: 45,
    color: '#059669',
  },
  {
    id: 'qa',
    name: '测试验收',
    start: '2026-11-16',
    end: '2026-11-20',
    progress: 20,
    color: '#f59e0b',
    textColor: '#18181b',
  },
]
```

## 扩展字段

任务上的业务扩展字段请放入 `meta?: Record<string, unknown>`。组件不会解析 `meta`，可从插槽参数中的 `task.meta` 读取；请勿依赖任意字段透传。

## API

### Props

| 属性                    | 类型                         | 默认值       | 说明                                           |
| ----------------------- | ---------------------------- | ------------ | ---------------------------------------------- |
| `tasks`                 | `GanttTask[]`                | —（必填）    | 层级任务数据                                   |
| `view`                  | `'day' \| 'week' \| 'month'` | `'day'`      | 时间粒度                                       |
| `startDate` / `endDate` | `DateLike`                   | —            | 显式显示范围，未传时根据任务推导               |
| `height`                | `string \| number`           | `'600px'`    | 根高度                                         |
| `sidebarWidth`          | `number`                     | `280`        | 左侧任务列宽度（支持 `v-model:sidebar-width`） |
| `sidebarResizable`      | `boolean`                    | `true`       | 允许拖拽任务列与时间轴之间的分割线调整宽度     |
| `minSidebarWidth`       | `number`                     | `140`        | 拖拽调整时任务列最小宽度（px）                 |
| `maxSidebarWidth`       | `number`                     | `600`        | 拖拽调整时任务列最大宽度（px）                 |
| `rowHeight`             | `number`                     | `44`         | 行高                                           |
| `taskHeight`            | `number`                     | `24`         | 任务条高度                                     |
| `dayWidth`              | `number`                     | 按视图回退   | 每日像素宽度                                   |
| `rangePadding`          | `number`                     | `3`          | 自动范围前后留白天数                           |
| `maxRangeDays`          | `number`                     | `730`        | 渲染范围安全上限，`0` 关闭                     |
| `readonly`              | `boolean`                    | `false`      | 只读                                           |
| `draggable`             | `boolean`                    | `true`       | 允许拖动任务条                                 |
| `resizable`             | `boolean`                    | `true`       | 允许拖动两端调整工期                           |
| `selectable`            | `boolean`                    | `true`       | 允许选中                                       |
| `showProgress`          | `boolean`                    | `true`       | 显示进度                                       |
| `showToday`             | `boolean`                    | `true`       | 显示今日线与高亮                               |
| `showWeekends`          | `boolean`                    | `true`       | 高亮周末                                       |
| `showDependencies`      | `boolean`                    | `true`       | 绘制依赖箭头                                   |
| `defaultExpandAll`      | `boolean`                    | `true`       | 分组默认展开                                   |
| `weekStartsOn`          | `number`                     | `1`          | 一周起始日，`0` = 周日                         |
| `locale`                | `string`                     | `'zh-CN'`    | `Intl` 日期区域                                |
| `selected`              | `GanttTaskId \| null`        | —            | 受控选中任务                                   |
| `loading`               | `boolean`                    | `false`      | 显示加载遮罩                                   |
| `scrollToToday`         | `boolean`                    | `false`      | 挂载后滚动到今日                               |
| `taskHeaderText`        | `string`                     | `'任务'`     | 任务列表标题                                   |
| `todayText`             | `string`                     | `'今天'`     | 今日线提示                                     |
| `emptyText`             | `string`                     | `'暂无任务'` | 空状态文本                                     |
| `progressText`          | `string`                     | `'进度'`     | 进度标签                                       |
| `contextMenuItems`      | `GanttContextMenuItems`      | —            | 右键菜单项，支持静态数组或函数                 |

### Emits

| 事件                  | 参数                                   | 说明                   |
| --------------------- | -------------------------------------- | ---------------------- |
| `update:selected`     | `id: GanttTaskId \| null`              | 选中项变化             |
| `update:sidebarWidth` | `width: number`                        | 拖拽调整任务列宽度变化 |
| `task-click`          | `task: GanttTask, event: MouseEvent`   | 点击任务               |
| `task-dblclick`       | `task: GanttTask, event: MouseEvent`   | 双击任务条             |
| `task-contextmenu`    | `task: GanttTask, event: MouseEvent`   | 右键任务行 / 任务条    |
| `context-menu-select` | `GanttContextMenuSelectEvent`          | 选择内置右键菜单项     |
| `task-update`         | `GanttTaskUpdateEvent`                 | 拖拽或键盘调整起止时间 |
| `task-drag-start`     | `task: GanttTask, mode: GanttDragMode` | 拖动开始               |
| `task-drag`           | `GanttTaskDragEvent`                   | 拖动预览               |
| `task-drag-end`       | `GanttDragEndEvent`                    | 拖动结束               |
| `expand`              | `task: GanttTask, expanded: boolean`   | 展开 / 收起分组        |
| `scroll`              | `{ scrollTop, scrollLeft }`            | 滚动（rAF 节流）       |

### Slots

| 插槽               | 参数                                                                         | 说明                                                        |
| ------------------ | ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `toolbar`          | `{ view, startDate, endDate, scrollToToday, scrollToTask }`                  | 顶部工具栏                                                  |
| `corner`           | `{ taskCount }`                                                              | 左上角表头                                                  |
| `header-primary`   | `{ segment, view }`                                                          | 时间轴一级表头单元格（年 / 月）                             |
| `header-secondary` | `{ segment, view }`                                                          | 时间轴二级表头单元格（日 / 周 / 月）                        |
| `sidebar`          | `{ task, row, depth, expanded, toggle }`                                     | 左侧任务列表单元格                                          |
| `task`             | `{ task, row, start, end, progress, color, dragging }`                       | 任务条 / 里程碑标签内容                                     |
| `milestone`        | `{ task, row, start, end, color, dragging }`                                 | 自定义里程碑节点图形（替换默认菱形）                        |
| `popover`          | `{ task, row, start, end, progress, duration, parent, dependencies, close }` | 自定义点击任务项后弹出的详情面板完整内容                    |
| `popover-footer`   | `{ task, row, start, end, progress, duration, parent, dependencies, close }` | 在内置详情面板底部追加自定义操作区（如编辑 / 查看详情按钮） |
| `tooltip`          | 同 `popover`                                                                 | 兼容别名，未传 `popover` 时作为详情面板自定义插槽生效       |
| `context-menu`     | `{ task, row, close, select }`                                               | 自定义右键菜单内容                                          |
| `empty`            | `{ view, startDate, endDate }`                                               | 空状态                                                      |
| `loading`          | `{ loading }`                                                                | 自定义加载遮罩内容                                          |

### 实例方法

| 方法                            | 类型                                          | 说明                       |
| ------------------------------- | --------------------------------------------- | -------------------------- |
| `rows`                          | `readonly: GanttRow[]`                        | 当前可见行                 |
| `scrollRef`                     | `HTMLElement \| undefined`                    | 滚动容器                   |
| `scrollToDate(value, options?)` | `(value: DateLike, options?) => void`         | 滚动到日期，可指定对齐方式 |
| `scrollToToday()`               | `() => void`                                  | 滚动到今日                 |
| `scrollToTask(id)`              | `(id: GanttTaskId) => Promise<void>`          | 展开父级并滚动到任务       |
| `getTaskById(id)`               | `(id: GanttTaskId) => GanttTask \| undefined` | 按 id 查找任务             |

### CSS 变量

组件自带亮/暗色独立令牌（同时作用于 `.w-gantt` 与 Teleport 到 `body` 的 `.w-gantt__context-menu`、`.w-gantt__popover`），不依赖外部主题文件：

| 变量                         | 亮色默认值 | 暗色默认值 | 说明                           |
| ---------------------------- | ---------- | ---------- | ------------------------------ |
| `--w-gantt-bg`               | `#ffffff`  | `#111215`  | 画布与侧栏背景色               |
| `--w-gantt-surface-subtle`   | `#f8f9fa`  | `#18191e`  | 表头一级区、微胶囊与悬浮底色   |
| `--w-gantt-surface-elevated` | `#ffffff`  | `#1c1d23`  | 右键菜单浮层背景色             |
| `--w-gantt-border`           | `#e4e4e7`  | `#272830`  | 结构边框与网格线基准色         |
| `--w-gantt-text`             | `#18181b`  | `#f4f4f5`  | 主文本颜色                     |
| `--w-gantt-text-muted`       | `#71717a`  | `#9898a6`  | 表头刻度、百分比与依赖线基准色 |
| `--w-gantt-accent`           | `#5a54f9`  | `#8b86fb`  | 今日线、焦点环与默认强调色     |
| `--w-gantt-danger`           | `#dc2626`  | `#f87171`  | 右键菜单危险操作色             |
| `--w-gantt-radius`           | `10px`     | `10px`     | 容器圆角                       |
| `--w-gantt-shadow`           | 轻层阴影   | 暗层阴影   | 容器阴影                       |

### 类名

| 类名                                                                        | 说明                                                                           |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `.w-gantt`                                                                  | 根容器，配合 `.is-loading` / `.is-dragging` / `.is-resizing-sidebar`           |
| `.w-gantt__toolbar` / `__viewport` / `__scroll` / `__canvas`                | 工具栏、视口包装器、滚动容器、画布                                             |
| `.w-gantt__resizer`                                                         | 任务列右侧可拖拽分割线（`role="separator"`，拖拽中带 `.is-resizing`）          |
| `.w-gantt__header` / `__corner` / `__header-row--primary` / `--secondary`   | 两级表头                                                                       |
| `.w-gantt__rows` / `__row`                                                  | 行容器；行配合 `.is-group` / `.is-selected`                                    |
| `.w-gantt__sidebar`                                                         | 固定任务列                                                                     |
| `.w-gantt__timeline` / `__bar`                                              | 时间轴与任务条；任务条配合 `.is-group` / `.is-milestone` / `.is-dragging`      |
| `.w-gantt__dependency-path`                                                 | 依赖连线                                                                       |
| `.w-gantt__today-line`                                                      | 今日线                                                                         |
| `.w-gantt__popover` / `__popover-header` / `__popover-meta`                 | 点击任务条后弹出的详情面板（Teleport 到 `body`，默认底部对齐并自适应视口边界） |
| `.w-gantt__context-menu` / `__context-menu-item` / `__context-menu-divider` | 右键菜单                                                                       |
| `.w-gantt__empty` / `__loading`                                             | 空状态与加载状态                                                               |

导出类型：`GanttProps`、`GanttTask`、`GanttRow`、`GanttInstance`、`GanttView`、`GanttDragMode`、`GanttTaskId`、`GanttContextMenuItem`、`GanttContextMenuItems`、`GanttContextMenuSelectEvent`、`GanttContextMenuSlotProps`，以及各事件 / 插槽参数类型。
