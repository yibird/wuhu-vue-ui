# Changelog

## 0.0.2 (2026-12-23)

### 新特性与优化

- **Slider Captcha**：新增无图片滑块模式（`mode="slider"`，拖至最右侧即通过验证），调小图片区与滑轨/滑块圆角（`6px` / `5px`），补充单元测试与文档示例。
- **Org Tree**：样式对齐 `vue3-tree-org`（纯白画布、细阴影卡片、`#108ffe` 主题蓝、纤细 `1.2px` 展开/收起按钮与 `40px` 连线），优化视口、交互与索引逻辑。
- **文档构建**：`vue-demo-base-loader` 自动为 `docs/public/` 下全部顶层文件与子目录补充 `DOCS_BASE` 前缀，修复线上环境 `Focus Cards`、`Image Accordion`、`Image Comparison Slider` 与 `Lens` 等示例图片失效问题。
- **基础 / 视觉 / 交互 / 数据组件**：统一优化亮暗主题令牌、`prefers-reduced-motion` 降级、动画过渡、边界条件与样式细节（涵盖 `core`、`copy`、`ellipsis`、`loading`、`permission`、`scrollbar`、`time`、`tooltip`、`view`、`animated-tooltip`、`card-stack`、`focus-cards`、`img-comparison-slider`、`lens`、`marquee`、`command-menu`、`context-menu`、`dock`、`icon-picker`、`radial-menu`、`tiptap-editor`、`file-viewer`、`gantt`、`json-viewer` 等）。

## 0.0.1 (2026-12-15)

Wuhu Vue UI 首个公开版本，包含 `@wuhu-vue-ui/core` 与 43 个按需独立发布的 Vue 3 组件包。

### 组件包一览

- **公共基础设施（1）**：`@wuhu-vue-ui/core`（防抖、节流、剪贴板、尺寸监听、媒体查询、受控状态等组合式函数与 DOM 工具）。
- **基础能力（15）**：`scrollbar`、`copy`、`highlight`、`time`、`lazy-container`、`resize-container`、`error-boundary`、`ellipsis`、`tooltip`、`permission`、`count-down`、`loading`、`view`、`exception`、`empty`。
- **视觉与动效（13）**：`gradient-text`、`number-ticker`、`marquee`、`text-animate`、`typing-animation`、`sliding-highlight`、`img-comparison-slider`、`lens`、`image-accordion`、`focus-cards`、`card-stack`、`ripple`、`animated-tooltip`。
- **交互增强（11）**：`command-menu`、`notch`、`context-menu`、`radial-menu`、`cropper`、`motion-group`、`slider-captcha`、`tiptap-editor`、`code-editor`、`dock`、`icon-picker`。
- **数据展示（4）**：`gantt`、`file-viewer`、`org-tree`、`json-viewer`（零 Monaco 依赖树形查看与虚拟滚动）。

### 核心特性

- **独立可安装与隔离设计令牌**：各组件包仅将 `vue`（`^3.5.0`）声明为 peerDependency，自带完整 `--w-<component>-*` 亮/暗双模式 CSS 变量与自动样式注入，亦支持通过 `./style.css` 显式引入。
- **双入口与严格类型**：提供浏览器 ESM（`index.js`）、Node/SSR 无样式入口（`index.node.js`）、完整 `.d.ts`（兼容 `NodeNext` 与严格 pnpm 隔离）与 Source Map，保留 `/* @__PURE__ */` Tree-shaking 注解。
- **质量与文档**：配套 877 条单元测试（含跨包 SSR / attrs / 令牌契约测试）、Oxlint/Oxfmt 规范与基于 Rspress 的组件文档站。
