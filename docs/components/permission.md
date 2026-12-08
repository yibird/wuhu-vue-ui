# Permission 权限控制

基于 `provide` / `inject` 的权限守卫，提供组件、`v-permission` 指令与 `usePermission` 组合式函数三种用法，支持 `all` / `any` 模式与局部显式权限列表。

:::warning{title="仅控制界面呈现，不替代服务端鉴权"}

`Permission` 与 `v-permission` 仅控制前端渲染与显隐，所有受保护接口仍必须在服务端独立校验权限。

:::

## 基础用法与回退插槽

在父级或应用根部调用 `setPermissions()` 注入响应式权限来源（支持数组、`Set`、`ref` 或 getter）。子级 `<Permission>` 默认 fail-closed：未注入上下文且未传 `permissions` 时拒绝渲染，并展示 `#fallback` 插槽。

<demo vue="../demos/permission/basic.vue" />

## 校验模式（all / any）

- `mode="all"`（默认）：`value` 中全部权限均满足时才通过。
- `mode="any"`：具备任意一个权限即通过。

<demo vue="../demos/permission/mode.vue" />

## 显式权限列表

直接传入 `permissions` 属性可跳过注入上下文，适合独立组件或局部权限覆盖场景。

<demo vue="../demos/permission/explicit.vue" />

## 指令 v-permission

无权限时通过 `display: none` 隐藏元素，权限恢复或卸载时自动还原原始 `display`。指令值支持字符串、数组或 `{ value, mode }` 对象。

<demo vue="../demos/permission/directive.vue" />

## 组合式函数 usePermission

在子组件逻辑中通过 `usePermission().has(value, mode)` 进行脚本级权限判断（如按钮禁用态或事件前置拦截）。

<demo vue="../demos/permission/composable.vue" />

## API

### Props

| 属性          | 类型                 | 默认值  | 说明                           |
| ------------- | -------------------- | ------- | ------------------------------ |
| `value`       | `string \| string[]` | —       | 需要的权限                     |
| `mode`        | `'all' \| 'any'`     | `'all'` | 全部满足或任意满足             |
| `permissions` | `string[]`           | —       | 显式权限列表，优先于注入上下文 |

- 空数组 `value: []` 遵循集合语义：`all` 模式视为满足，`any` 模式视为不满足；无提供者时始终拒绝。

### Slots

| 插槽       | 说明         |
| ---------- | ------------ |
| `default`  | 有权限时渲染 |
| `fallback` | 无权限时渲染 |

### 导出 API

| 名称              | 类型                                                          | 说明                                     |
| ----------------- | ------------------------------------------------------------- | ---------------------------------------- |
| `PERMISSION_KEY`  | `InjectionKey<PermissionContext>`                             | 注入键，可用于自定义 provide             |
| `setPermissions`  | `(source: MaybeRefOrGetter<string[] \| Set<string>>) => void` | 向子级提供响应式权限来源                 |
| `usePermission`   | `() => PermissionContext`                                     | 读取上下文；无提供者时返回默认拒绝的实现 |
| `checkPermission` | `(required, granted, mode?) => boolean`                       | 独立权限校验纯函数                       |
| `vPermission`     | `ObjectDirective<HTMLElement, PermissionDirectiveValue>`      | 指令形式，无权限时隐藏元素               |
