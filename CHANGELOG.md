# Changelog

## 0.0.4 (2026-12-25)

### 新特性与优化

- **Tiptap Editor**：新增 `tools` prop（导出 `DEFAULT_TIPTAP_TOOLS` / `TiptapEditorToolId`），按需注册工具与扩展；拆分 7 个浮动弹层（`ToolbarFloatingPopover.vue`）、图片上传表单、表格菜单、实时预览与打印模块为异步 chunk；参考 ProseKit 优化排版、表格选中边框与细滚动条样式；优化 `token.less` / `index.less` 与 `TableBubbleMenu` 拖拽/悬停缓存及 `EditorPreview` 渲染守卫。
- **构建与产物体积**：`scripts/vite.library.ts` 切换至 Rolldown 原生 `oxc` 压缩与 `output.comments`（仅在 `core` 保留 `/* @__PURE__ */`），并配置 `css.lightningcss.exclude: 1 << 20` 消除无用的 `--lightningcss-light`/`--lightningcss-dark` 变量。44 个组件包 Browser JS 原始总计减少 `193,927 B`（`-21.5%`，gzip `-9.5%`），Node JS 减少 `151,587 B`（`-25.2%`），CSS 减少 `23,493 B`（`-6.7%`）。
- **组件修复与性能**：完成 44 个包审计修复（涵盖 `gantt`、`dock` 安全 URL 校验、`lens`、`json-viewer` 亮色覆盖、`loading` 全屏焦点陷阱、`permission` 新增 `./style.css` 与 `node` 入口等）；`file-viewer` 抽离 `code-language.ts`（文本预览不再拉取 `code` 高亮 chunk）、共享滚动条样式并改为二分查找滚动同步；`json-viewer` / `gantt` / `org-tree` 精简 `token.less` 并复用图标组件；`radial-menu`、`slider-captcha`、`motion-group`、`icon-picker` 与 `img-comparison-slider` 优化重排、监听与样式体积。
- **文档与示例**：`VueDemo.tsx` 移除挂载容器 `display: none` 并改为 `IntersectionObserver` 懒挂载；10 个示例目录抽离共享 `./demo.less`；修复 `cropper` 工具栏、暗黑模式适配与定时/遮罩清理；`generate-file-viewer-samples.mjs --docs-only` 补齐 7 个缺失样例（共 16 个）；修正 `tiptap-editor.md` 插槽表并补充 `tools.vue` 示例。

## 0.0.3 (2026-12-24)

### 破坏性变更

- **主题属性统一**：将全仓库亮/暗主题属性从 `data-w-theme` 迁移为 `data-theme`，覆盖所有组件 `token.less`、运行时主题读取与 Teleport 层镜像逻辑、文档、Playground、主题令牌契约测试及设计系统规范。

### 工具链与依赖升级

- **构建与测试**：升级 `vite`（`^7.3.7` → `^8.4.5`）、`vite-plugin-dts`（`^4.5.4` → `^5.1.2`）、`vite-plus`（`^1.3.0` → `^1.11.1`）、`@vitejs/plugin-vue`（`^6.0.10` → `^6.1.2`）、`@vue/test-utils`（`^2.5.1` → `^2.6.0`）、`vue-tsc`（`^3.3.13` → `^3.4.4`）与 `vue`（`^3.5.44` → `^3.5.48`）。
- **构建配置适配**：`scripts/vite.library.ts` 迁移至 Vite 8 API（`transformWithEsbuild` → `minify`、`outDir` → `outDirs`、`rollupOptions` → `rolldownOptions`）。
- **文档与运行时依赖**：升级 `@rspress/core`（`^2.1.6` → `^2.2.0`）、`monaco-editor`（`^0.57.0` → `^0.58.0`）、`antdv-next`（`^1.7.0` → `^1.8.7`）、`pdfjs-dist`（`^6.4.299` → `^6.5.438`）、`@tanstack/vue-virtual`（`^3.13.47` → `^3.14.4`）、`@tiptap/*`（`^3.32.0` → `^3.35.3`）与 `@floating-ui/vue`（`^2.0.1` → `^2.0.2`）。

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
