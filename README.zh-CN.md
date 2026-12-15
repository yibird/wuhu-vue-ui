<div align="center">
  <a href="https://yibird.github.io/wuhu-vue-ui/">
    <img src="./docs/public/logo.svg" width="96" height="96" alt="Wuhu Vue UI Logo" />
  </a>

  <h1>Wuhu Vue UI</h1>

  <p>为复杂业务场景而生的模块化 Vue 3 桌面端组件库。</p>

  <p>
    <a href="https://yibird.github.io/wuhu-vue-ui/">官方文档</a> ·
    <a href="https://yibird.github.io/wuhu-vue-ui/guide/getting-started">快速开始</a> ·
    <a href="https://yibird.github.io/wuhu-vue-ui/components/scrollbar">组件总览</a> ·
    <a href="./CHANGELOG.md">更新日志</a>
  </p>

  <p>
    <a href="./README.md">English</a> | <strong>简体中文</strong>
  </p>
</div>

## 核心特性

- **独立组件包**：包含 43 个面向桌面端的 Vue 3 业务组件包与 `@wuhu-vue-ui/core`，按需安装，零跨包隐式耦合。
- **自动注入样式 & 支持 SSR**：浏览器入口自动引入组件样式，开箱即用；同时提供无 CSS 依赖的 `node` 导出条件，适配 SSR 场景。
- **设计令牌驱动**：基于独立的 `--w-<component>-*` CSS 变量体系，内置亮色 / 暗色双主题，轻松定制品牌风格。
- **严格 TypeScript & 无障碍支持**：基于 Vue 3.5 `<script setup lang="ts">` 与完整 `.d.ts` 类型声明，内建键盘导航与 WAI-ARIA 语义。

## 安装与使用

按需安装所需的组件包：

```bash
pnpm add @wuhu-vue-ui/scrollbar
# 或
npm install @wuhu-vue-ui/scrollbar
# 或
yarn add @wuhu-vue-ui/scrollbar
```

直接引入即可使用，无需手动引入全局样式文件：

```vue
<script setup lang="ts">
import { Scrollbar } from '@wuhu-vue-ui/scrollbar'
</script>

<template>
  <Scrollbar height="320px">
    <YourLongContent />
  </Scrollbar>
</template>
```

完整的 43 个组件清单、交互式在线演示、Props / Events / Slots API 与主题定制说明，请查阅 [官方文档](https://yibird.github.io/wuhu-vue-ui/)：

- [快速开始](https://yibird.github.io/wuhu-vue-ui/guide/getting-started)
- [样式与设计令牌](https://yibird.github.io/wuhu-vue-ui/guide/styling)
- [组件总览](https://yibird.github.io/wuhu-vue-ui/components/scrollbar)

## 组件一览

点击组件名即可跳转到官方文档，查看在线演示、Props / Events / Slots 与主题令牌说明。

### 基础能力

| 包名                            | 组件                                                                                | 说明                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `@wuhu-vue-ui/scrollbar`        | [Scrollbar](https://yibird.github.io/wuhu-vue-ui/components/scrollbar)              | 模拟原生滚动行为的自定义滚动条，支持纵向与横向滚动      |
| `@wuhu-vue-ui/copy`             | [Copy](https://yibird.github.io/wuhu-vue-ui/components/copy)                        | 剪贴板写入组件，支持同步 / 异步数据源与状态反馈         |
| `@wuhu-vue-ui/highlight`        | [Highlight](https://yibird.github.io/wuhu-vue-ui/components/highlight)              | 安全的多关键词文本高亮，不使用 `v-html`                 |
| `@wuhu-vue-ui/time`             | [Time](https://yibird.github.io/wuhu-vue-ui/components/time)                        | 基于 `Intl.RelativeTimeFormat` 的自动刷新相对时间       |
| `@wuhu-vue-ui/lazy-container`   | [LazyContainer](https://yibird.github.io/wuhu-vue-ui/components/lazy-container)     | 基于 `IntersectionObserver` 的懒渲染容器                |
| `@wuhu-vue-ui/resize-container` | [ResizeContainer](https://yibird.github.io/wuhu-vue-ui/components/resize-container) | 基于 `ResizeObserver` 的尺寸监听容器，支持防抖          |
| `@wuhu-vue-ui/error-boundary`   | [ErrorBoundary](https://yibird.github.io/wuhu-vue-ui/components/error-boundary)     | 捕获后代组件渲染错误，提供可重置的回退视图              |
| `@wuhu-vue-ui/ellipsis`         | [Ellipsis](https://yibird.github.io/wuhu-vue-ui/components/ellipsis)                | 单行 / 多行文本省略，支持展开收起与悬浮提示             |
| `@wuhu-vue-ui/permission`       | [Permission](https://yibird.github.io/wuhu-vue-ui/components/permission)            | 支持组件、组合式函数与指令的权限校验（`all` / `any`）   |
| `@wuhu-vue-ui/count-down`       | [CountDown](https://yibird.github.io/wuhu-vue-ui/components/count-down)             | 支持漂移校正、暂停、重置与自定义格式的倒计时            |
| `@wuhu-vue-ui/loading`          | [Loading](https://yibird.github.io/wuhu-vue-ui/components/loading)                  | 5 种内置加载动画，支持遮罩与命令式调用                  |
| `@wuhu-vue-ui/view`             | [View](https://yibird.github.io/wuhu-vue-ui/components/view)                        | 可组合的 Header / Sider / Content / Footer 页面布局容器 |
| `@wuhu-vue-ui/exception`        | [Exception](https://yibird.github.io/wuhu-vue-ui/components/exception)              | 内置 400 / 403 / 404 / 500 异常页与插图                 |
| `@wuhu-vue-ui/empty`            | [Empty](https://yibird.github.io/wuhu-vue-ui/components/empty)                      | 统一空状态占位，内置插图并支持操作插槽                  |
| `@wuhu-vue-ui/tooltip`          | [Tooltip](https://yibird.github.io/wuhu-vue-ui/components/tooltip)                  | 悬浮 / 聚焦文字提示，支持组件与指令用法及自动翻转       |

### 视觉表达

| 包名                                 | 组件                                                                                           | 说明                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `@wuhu-vue-ui/gradient-text`         | [GradientText](https://yibird.github.io/wuhu-vue-ui/components/gradient-text)                  | 线性、径向与锥形渐变文字，支持流动动画               |
| `@wuhu-vue-ui/number-ticker`         | [NumberTicker](https://yibird.github.io/wuhu-vue-ui/components/number-ticker)                  | 逐位滚动的数字动画，支持千分位与多语言格式           |
| `@wuhu-vue-ui/sliding-highlight`     | [SlidingHighlight](https://yibird.github.io/wuhu-vue-ui/components/sliding-highlight)          | 跟随悬浮 / 焦点的滑块高亮容器                        |
| `@wuhu-vue-ui/marquee`               | [Marquee](https://yibird.github.io/wuhu-vue-ui/components/marquee)                             | 无缝循环的横向 / 纵向无限滚动容器                    |
| `@wuhu-vue-ui/text-animate`          | [TextAnimate](https://yibird.github.io/wuhu-vue-ui/components/text-animate)                    | 按字符 / 词组 / 行错峰入场的文本动画，内置 10 套预设 |
| `@wuhu-vue-ui/typing-animation`      | [TypingAnimation](https://yibird.github.io/wuhu-vue-ui/components/typing-animation)            | 逐字打字与回删动画，支持多词循环与光标样式           |
| `@wuhu-vue-ui/img-comparison-slider` | [ImageComparisonSlider](https://yibird.github.io/wuhu-vue-ui/components/img-comparison-slider) | 支持拖拽、触摸与键盘操作的图片对比滑块               |
| `@wuhu-vue-ui/lens`                  | [Lens](https://yibird.github.io/wuhu-vue-ui/components/lens)                                   | 圆形局部放大镜容器，支持悬浮跟随与静态锁定           |
| `@wuhu-vue-ui/image-accordion`       | [ImageAccordion](https://yibird.github.io/wuhu-vue-ui/components/image-accordion)              | 悬停展开的图片手风琴，邻近面板平滑渐变让位           |
| `@wuhu-vue-ui/card-stack`            | [CardStack](https://yibird.github.io/wuhu-vue-ui/components/card-stack)                        | 自动轮换的卡片堆叠，支持手动切换与暂停               |
| `@wuhu-vue-ui/focus-cards`           | [FocusCards](https://yibird.github.io/wuhu-vue-ui/components/focus-cards)                      | 悬停 / 聚焦时突出单张卡片的图片网格                  |
| `@wuhu-vue-ui/ripple`                | [Ripple](https://yibird.github.io/wuhu-vue-ui/components/ripple)                               | Material 风格点击水波纹，支持组件、指令与组合式函数  |
| `@wuhu-vue-ui/animated-tooltip`      | [AnimatedTooltip](https://yibird.github.io/wuhu-vue-ui/components/animated-tooltip)            | 重叠头像组与弹簧物理倾斜悬浮提示卡                   |

### 交互增强

| 包名                          | 组件                                                                            | 说明                                                                |
| ----------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `@wuhu-vue-ui/command-menu`   | [CommandMenu](https://yibird.github.io/wuhu-vue-ui/components/command-menu)     | 模态命令与搜索面板，支持分组过滤、虚拟列表与键盘导航                |
| `@wuhu-vue-ui/context-menu`   | [ContextMenu](https://yibird.github.io/wuhu-vue-ui/components/context-menu)     | 命令式右键菜单，支持多级嵌套子菜单、快捷键与自动定位                |
| `@wuhu-vue-ui/radial-menu`    | [RadialMenu](https://yibird.github.io/wuhu-vue-ui/components/radial-menu)       | 扇形轮盘式径向菜单，支持双层嵌套扇环、色板与多级下钻                |
| `@wuhu-vue-ui/notch`          | [Notch](https://yibird.github.io/wuhu-vue-ui/components/notch)                  | 灵动岛式分组控制栏，点击在同一胶囊内展开选项面板                    |
| `@wuhu-vue-ui/slider-captcha` | [SliderCaptcha](https://yibird.github.io/wuhu-vue-ui/components/slider-captcha) | 基于 Canvas 的滑块拼图验证码，支持拖拽与键盘操作                    |
| `@wuhu-vue-ui/cropper`        | [Cropper](https://yibird.github.io/wuhu-vue-ui/components/cropper)              | 基于 Cropper.js 2 的图片裁剪，支持缩放、旋转、比例锁定与导出        |
| `@wuhu-vue-ui/motion-group`   | [MotionGroup](https://yibird.github.io/wuhu-vue-ui/components/motion-group)     | 基于 FLIP 的列表重排与过滤进出场动画，内置 4 套预设                 |
| `@wuhu-vue-ui/tiptap-editor`  | [TiptapEditor](https://yibird.github.io/wuhu-vue-ui/components/tiptap-editor)   | 基于 Tiptap 的富文本编辑器，内置表格、音视频、格式刷与实时预览      |
| `@wuhu-vue-ui/code-editor`    | [CodeEditor](https://yibird.github.io/wuhu-vue-ui/components/code-editor)       | 基于 Monaco Editor 的代码编辑器，支持 `v-model`、主题切换与只读模式 |
| `@wuhu-vue-ui/dock`           | [Dock](https://yibird.github.io/wuhu-vue-ui/components/dock)                    | macOS 风格程序坞，支持四向布局与指针放大动画                        |
| `@wuhu-vue-ui/icon-picker`    | [IconPicker](https://yibird.github.io/wuhu-vue-ui/components/icon-picker)       | 分组、搜索与虚拟滚动的图标选择器，支持类名与 VNode 图标             |

### 数据展示

| 包名                       | 组件                                                                      | 说明                                                                 |
| -------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `@wuhu-vue-ui/gantt`       | [Gantt](https://yibird.github.io/wuhu-vue-ui/components/gantt)            | 层级甘特图，支持依赖连线、里程碑、日 / 周 / 月视图与拖拽排期         |
| `@wuhu-vue-ui/file-viewer` | [FileViewer](https://yibird.github.io/wuhu-vue-ui/components/file-viewer) | 统一预览 PDF、Office、EPUB、图片、音视频、Markdown、代码与压缩包     |
| `@wuhu-vue-ui/org-tree`    | [OrgTree](https://yibird.github.io/wuhu-vue-ui/components/org-tree)       | 可缩放平移、拖拽改父级与右键操作的组织架构图                         |
| `@wuhu-vue-ui/json-viewer` | [JsonViewer](https://yibird.github.io/wuhu-vue-ui/components/json-viewer) | 零 Monaco 依赖的高性能树形 JSON 查看器，支持虚拟滚动、搜索与亮暗主题 |

> 另提供 `@wuhu-vue-ui/core` 公共工具与 Vue 组合式函数包（`debounce`、`throttle`、`copyText`、`useCopy`、`useDebounce`、`useThrottle` 等）。

## 本地开发

环境要求：**Node.js** `^22.18.0 || ^24.11.0 || >=26.0.0`，**pnpm** `>= 10`。

```bash
pnpm install   # 安装依赖
pnpm dev       # 启动 Rspress 文档站（http://127.0.0.1:9191）
pnpm check     # 运行 lint、格式检查、类型检查与单元测试
pnpm build     # 构建全部组件包
```

## 开源协议

[MIT](./LICENSE)
