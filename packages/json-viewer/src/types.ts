import type { StyleValue } from 'vue'

export type JsonViewerTheme = 'auto' | 'light' | 'dark' | 'vs' | 'vs-dark'

export type JsonViewerClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

/** Semantic class names for the JSON viewer parts. */
export interface JsonViewerClasses {
  root?: JsonViewerClassValue
  toolbar?: JsonViewerClassValue
  search?: JsonViewerClassValue
  searchInput?: JsonViewerClassValue
  actions?: JsonViewerClassValue
  body?: JsonViewerClassValue
  row?: JsonViewerClassValue
  gutter?: JsonViewerClassValue
  content?: JsonViewerClassValue
  status?: JsonViewerClassValue
  breadcrumbs?: JsonViewerClassValue
  stats?: JsonViewerClassValue
  empty?: JsonViewerClassValue
}

/** Semantic inline styles for the JSON viewer parts. */
export interface JsonViewerStyles {
  root?: StyleValue
  toolbar?: StyleValue
  search?: StyleValue
  searchInput?: StyleValue
  actions?: StyleValue
  body?: StyleValue
  row?: StyleValue
  gutter?: StyleValue
  content?: StyleValue
  status?: StyleValue
  breadcrumbs?: StyleValue
  stats?: StyleValue
  empty?: StyleValue
}

export type JsonViewerResolvedTheme = 'light' | 'dark'

export type JsonViewerNodeType =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'undefined'
  | 'circular'

export interface JsonViewerNodeEvent {
  /** JSONPath of the node, e.g. `$.meta.stars` or `$.features[0]`. */
  path: string
  /** Property key or array index (`null` for the root node). */
  key: string | number | null
  /** Original runtime value represented by this node. */
  value: unknown
  /** Classified JSON value type. */
  type: JsonViewerNodeType
  /** Nesting depth starting at `0` for the root node. */
  depth: number
}

export interface JsonViewerToolbarSlotProps {
  theme: JsonViewerResolvedTheme
  query: string
  matchCount: number
  activeMatchIndex: number
  nodeCount: number
  expandAll: (depth?: number) => void
  collapseAll: (depth?: number) => void
  toggleTheme: () => void
  copy: () => Promise<boolean>
}

export interface JsonViewerProps {
  /** JSON value (object, array, primitive) or a JSON string to display. */
  value: unknown
  /** Container height. Numbers are treated as pixels. Defaults to `'320px'`. */
  height?: string | number
  /** Container width. Numbers are treated as pixels. Defaults to `'100%'`. */
  width?: string | number
  /**
   * Color theme. `'auto'` follows host `[data-w-theme]` / `.dark` or OS
   * preference. `'vs'` and `'vs-dark'` are supported aliases for `'light'` and
   * `'dark'`.
   */
  theme?: JsonViewerTheme
  /** Number of spaces used for formatting and visual indentation (0–10). */
  indent?: number
  /** Initial expanded depth. `0` collapses the root; `Infinity` expands all. */
  expandDepth?: number
  /** Show the top toolbar (search, fold controls, theme switch, copy). */
  showToolbar?: boolean
  /** Show the bottom breadcrumb path and summary status bar. */
  showStatusBar?: boolean
  /** Show line numbers in the left gutter. */
  showLineNumbers?: boolean
  /** Enable copy buttons on the toolbar and hovered rows. */
  copyable?: boolean
  /** Show the search box in the toolbar. */
  searchable?: boolean
  /** Show the light/dark theme toggle button in the toolbar. */
  showThemeToggle?: boolean
  /** Sort object keys alphabetically when building the tree. */
  sortKeys?: boolean
  /** Wrap long string values instead of scrolling horizontally. */
  wordWrap?: boolean
  /** Render double quotes around object property keys. */
  quotedKeys?: boolean
  /** Maximum characters shown for string values before truncation toggle. */
  maxStringLength?: number
  /** Empty state message when `value` is `undefined` or blank. */
  emptyText?: string
  /** Semantic class names for the component parts. */
  classes?: JsonViewerClasses
  /** Semantic inline styles for the component parts. */
  styles?: JsonViewerStyles
}

export interface JsonViewerEmits {
  'update:theme': [theme: JsonViewerResolvedTheme]
  select: [node: JsonViewerNodeEvent]
  copy: [payload: { text: string; path: string }]
  toggle: [payload: { path: string; expanded: boolean }]
}

export interface JsonViewerSlots {
  toolbar?: (props: JsonViewerToolbarSlotProps) => unknown
  empty?: () => unknown
}

export interface JsonViewerExpose {
  /** Expand all collapsible nodes (optionally up to `depth`). */
  expandAll: (depth?: number) => void
  /** Collapse all collapsible nodes (optionally keeping levels below `depth` open; defaults to `1`). */
  collapseAll: (depth?: number) => void
  /** Toggle expansion state for a specific JSONPath (e.g. `$.meta`). */
  togglePath: (path: string) => void
  /** Set search query programmatically. */
  search: (query: string) => void
  /** Navigate to the next search match. */
  nextMatch: () => void
  /** Navigate to the previous search match. */
  prevMatch: () => void
  /** Copy full formatted JSON (or the value at a specific path) to clipboard. */
  copy: (path?: string) => Promise<boolean>
  /** Focus the viewer tree region. */
  focus: () => void
  /** Formatted JSON computed from the current `value` prop. */
  getFormattedValue: () => string
  /** Current formatted JSON value string. */
  getValue: () => string
  /** Set the color theme explicitly. */
  setTheme: (theme: JsonViewerResolvedTheme) => void
  /** Toggle between light and dark themes. */
  toggleTheme: () => void
}
