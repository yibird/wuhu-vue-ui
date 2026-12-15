<div align="center">
  <a href="https://yibird.github.io/wuhu-vue-ui/">
    <img src="./docs/public/logo.svg" width="96" height="96" alt="Wuhu Vue UI Logo" />
  </a>

  <h1>Wuhu Vue UI</h1>

  <p>A modular Vue 3 component library built for complex desktop applications.</p>

  <p>
    <a href="https://yibird.github.io/wuhu-vue-ui/">Documentation</a> ·
    <a href="https://yibird.github.io/wuhu-vue-ui/guide/getting-started">Getting Started</a> ·
    <a href="https://yibird.github.io/wuhu-vue-ui/components/scrollbar">Components</a> ·
    <a href="./CHANGELOG.md">Changelog</a>
  </p>

  <p>
    <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
  </p>
</div>

## Features

- **Independent Packages**: 43 desktop-focused Vue 3 component packages plus `@wuhu-vue-ui/core`—install only what you need with zero implicit cross-package coupling.
- **Auto-Injected Styles & SSR Ready**: Component styles are bundled and imported automatically in browser builds, while a CSS-free `node` export supports Node SSR out of the box.
- **Design Token Driven**: Isolated `--w-<component>-*` CSS custom properties with built-in light and dark themes for effortless brand customization.
- **Strict TypeScript & Accessibility**: Built with Vue 3.5 `<script setup lang="ts">`, complete `.d.ts` definitions, keyboard navigation, and WAI-ARIA semantics.

## Installation & Usage

Install any component package on demand:

```bash
pnpm add @wuhu-vue-ui/scrollbar
# or
npm install @wuhu-vue-ui/scrollbar
# or
yarn add @wuhu-vue-ui/scrollbar
```

Import and use it directly—no separate global stylesheet required:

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

For the full catalog of 43 components, interactive demos, Props / Events / Slots APIs, and theming guides, please visit the [Official Documentation](https://yibird.github.io/wuhu-vue-ui/):

- [Getting Started](https://yibird.github.io/wuhu-vue-ui/guide/getting-started)
- [Styling & Design Tokens](https://yibird.github.io/wuhu-vue-ui/guide/styling)
- [Component Catalog](https://yibird.github.io/wuhu-vue-ui/components/scrollbar)

## Components

Click any component to view interactive demos, Props, Events, Slots, and theme tokens in the official documentation.

### Foundation

| Package                         | Component                                                                           | Description                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `@wuhu-vue-ui/scrollbar`        | [Scrollbar](https://yibird.github.io/wuhu-vue-ui/components/scrollbar)              | Custom overlay scrollbar with vertical and horizontal support             |
| `@wuhu-vue-ui/copy`             | [Copy](https://yibird.github.io/wuhu-vue-ui/components/copy)                        | Clipboard copy button with sync/async sources and feedback states         |
| `@wuhu-vue-ui/highlight`        | [Highlight](https://yibird.github.io/wuhu-vue-ui/components/highlight)              | Safe multi-keyword text highlighter without `v-html`                      |
| `@wuhu-vue-ui/time`             | [Time](https://yibird.github.io/wuhu-vue-ui/components/time)                        | Auto-updating relative time powered by `Intl.RelativeTimeFormat`          |
| `@wuhu-vue-ui/lazy-container`   | [LazyContainer](https://yibird.github.io/wuhu-vue-ui/components/lazy-container)     | Lazy rendering container based on `IntersectionObserver`                  |
| `@wuhu-vue-ui/resize-container` | [ResizeContainer](https://yibird.github.io/wuhu-vue-ui/components/resize-container) | Debounced element size observer powered by `ResizeObserver`               |
| `@wuhu-vue-ui/error-boundary`   | [ErrorBoundary](https://yibird.github.io/wuhu-vue-ui/components/error-boundary)     | Catches descendant render errors with resettable fallback UI              |
| `@wuhu-vue-ui/ellipsis`         | [Ellipsis](https://yibird.github.io/wuhu-vue-ui/components/ellipsis)                | Single/multi-line text truncation with expand toggle and tooltip          |
| `@wuhu-vue-ui/permission`       | [Permission](https://yibird.github.io/wuhu-vue-ui/components/permission)            | Permission guard via component, composable, and directive (`all` / `any`) |
| `@wuhu-vue-ui/count-down`       | [CountDown](https://yibird.github.io/wuhu-vue-ui/components/count-down)             | Drift-corrected countdown timer with pause, reset, and formatting         |
| `@wuhu-vue-ui/loading`          | [Loading](https://yibird.github.io/wuhu-vue-ui/components/loading)                  | 5 built-in spinner animations with overlay and imperative API             |
| `@wuhu-vue-ui/view`             | [View](https://yibird.github.io/wuhu-vue-ui/components/view)                        | Composable Header / Sider / Content / Footer layout container             |
| `@wuhu-vue-ui/exception`        | [Exception](https://yibird.github.io/wuhu-vue-ui/components/exception)              | Built-in 400 / 403 / 404 / 500 error pages with illustrations             |
| `@wuhu-vue-ui/empty`            | [Empty](https://yibird.github.io/wuhu-vue-ui/components/empty)                      | Empty-state placeholder with built-in illustrations and action slots      |
| `@wuhu-vue-ui/tooltip`          | [Tooltip](https://yibird.github.io/wuhu-vue-ui/components/tooltip)                  | Hover/focus tooltip via component or directive with auto-flip             |

### Visual & Motion

| Package                              | Component                                                                                      | Description                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `@wuhu-vue-ui/gradient-text`         | [GradientText](https://yibird.github.io/wuhu-vue-ui/components/gradient-text)                  | Linear, radial, and conic animated gradient text                    |
| `@wuhu-vue-ui/number-ticker`         | [NumberTicker](https://yibird.github.io/wuhu-vue-ui/components/number-ticker)                  | Smooth digit-rolling number animation with locale formatting        |
| `@wuhu-vue-ui/sliding-highlight`     | [SlidingHighlight](https://yibird.github.io/wuhu-vue-ui/components/sliding-highlight)          | Smooth hover/focus highlight indicator for direct children          |
| `@wuhu-vue-ui/marquee`               | [Marquee](https://yibird.github.io/wuhu-vue-ui/components/marquee)                             | Seamless infinite horizontal or vertical marquee container          |
| `@wuhu-vue-ui/text-animate`          | [TextAnimate](https://yibird.github.io/wuhu-vue-ui/components/text-animate)                    | Staggered character/word/line text entrance with 10 presets         |
| `@wuhu-vue-ui/typing-animation`      | [TypingAnimation](https://yibird.github.io/wuhu-vue-ui/components/typing-animation)            | Typewriter animation with multi-word looping and cursor styles      |
| `@wuhu-vue-ui/img-comparison-slider` | [ImageComparisonSlider](https://yibird.github.io/wuhu-vue-ui/components/img-comparison-slider) | Draggable, touch, and keyboard-accessible before/after image slider |
| `@wuhu-vue-ui/lens`                  | [Lens](https://yibird.github.io/wuhu-vue-ui/components/lens)                                   | Circular magnifying lens container with hover follow and lock modes |
| `@wuhu-vue-ui/image-accordion`       | [ImageAccordion](https://yibird.github.io/wuhu-vue-ui/components/image-accordion)              | Hover-expanding image strip accordion with smooth neighbor falloff  |
| `@wuhu-vue-ui/card-stack`            | [CardStack](https://yibird.github.io/wuhu-vue-ui/components/card-stack)                        | Auto-rotating stacked card deck with manual switching and pause     |
| `@wuhu-vue-ui/focus-cards`           | [FocusCards](https://yibird.github.io/wuhu-vue-ui/components/focus-cards)                      | Image card grid that spotlights the hovered/focused card            |
| `@wuhu-vue-ui/ripple`                | [Ripple](https://yibird.github.io/wuhu-vue-ui/components/ripple)                               | Material-style click ripple via component, directive, or composable |
| `@wuhu-vue-ui/animated-tooltip`      | [AnimatedTooltip](https://yibird.github.io/wuhu-vue-ui/components/animated-tooltip)            | Overlapping avatar group with spring-tilting hover tooltip          |

### Interaction

| Package                       | Component                                                                       | Description                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `@wuhu-vue-ui/command-menu`   | [CommandMenu](https://yibird.github.io/wuhu-vue-ui/components/command-menu)     | Modal command palette with grouped filtering, virtualization, and keyboard nav   |
| `@wuhu-vue-ui/context-menu`   | [ContextMenu](https://yibird.github.io/wuhu-vue-ui/components/context-menu)     | Imperative context menu with nested submenus, shortcuts, and viewport clamping   |
| `@wuhu-vue-ui/radial-menu`    | [RadialMenu](https://yibird.github.io/wuhu-vue-ui/components/radial-menu)       | Radial pie menu with nested rings, color swatches, and drill-down                |
| `@wuhu-vue-ui/notch`          | [Notch](https://yibird.github.io/wuhu-vue-ui/components/notch)                  | Dynamic-island style control bar with expandable grouped panels                  |
| `@wuhu-vue-ui/slider-captcha` | [SliderCaptcha](https://yibird.github.io/wuhu-vue-ui/components/slider-captcha) | Canvas jigsaw slider captcha with drag and keyboard support                      |
| `@wuhu-vue-ui/cropper`        | [Cropper](https://yibird.github.io/wuhu-vue-ui/components/cropper)              | Image cropper built on Cropper.js 2 with zoom, rotate, aspect lock, and export   |
| `@wuhu-vue-ui/motion-group`   | [MotionGroup](https://yibird.github.io/wuhu-vue-ui/components/motion-group)     | FLIP list reordering and filter transitions with 4 built-in presets              |
| `@wuhu-vue-ui/tiptap-editor`  | [TiptapEditor](https://yibird.github.io/wuhu-vue-ui/components/tiptap-editor)   | Rich-text editor built on Tiptap with tables, media, format painter, and preview |
| `@wuhu-vue-ui/code-editor`    | [CodeEditor](https://yibird.github.io/wuhu-vue-ui/components/code-editor)       | Monaco-powered code editor with `v-model`, theme switching, and read-only mode   |
| `@wuhu-vue-ui/dock`           | [Dock](https://yibird.github.io/wuhu-vue-ui/components/dock)                    | macOS-style dock with 4-side placement and pointer magnification                 |
| `@wuhu-vue-ui/icon-picker`    | [IconPicker](https://yibird.github.io/wuhu-vue-ui/components/icon-picker)       | Virtualized, searchable, grouped icon picker for class or VNode icons            |

### Data Display

| Package                    | Component                                                                 | Description                                                                   |
| -------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `@wuhu-vue-ui/gantt`       | [Gantt](https://yibird.github.io/wuhu-vue-ui/components/gantt)            | Hierarchical Gantt chart with dependencies, milestones, and drag scheduling   |
| `@wuhu-vue-ui/file-viewer` | [FileViewer](https://yibird.github.io/wuhu-vue-ui/components/file-viewer) | Unified previewer for PDF, Office, EPUB, media, Markdown, code, and archives  |
| `@wuhu-vue-ui/org-tree`    | [OrgTree](https://yibird.github.io/wuhu-vue-ui/components/org-tree)       | Zoomable, pannable org chart with drag reparenting and context menu           |
| `@wuhu-vue-ui/json-viewer` | [JsonViewer](https://yibird.github.io/wuhu-vue-ui/components/json-viewer) | Zero-Monaco virtualized tree JSON viewer with search, breadcrumbs, and themes |

> Plus `@wuhu-vue-ui/core` for shared utilities and Vue composables (`debounce`, `throttle`, `copyText`, `useCopy`, `useDebounce`, `useThrottle`, etc.).

## Development

Requires **Node.js** `^22.18.0 || ^24.11.0 || >=26.0.0` and **pnpm** `>= 10`.

```bash
pnpm install   # Install workspace dependencies
pnpm dev       # Start the Rspress documentation site (http://127.0.0.1:9191)
pnpm check     # Run lint, format check, typecheck, and unit tests
pnpm build     # Build all packages
```

## License

[MIT](./LICENSE)
