import type { Component } from 'vue'
import type { FileViewerKind, FileViewerRendererComponent } from '../types'

type RendererModule = { default: Component } | Component

export type FileViewerRendererLoader = () => Promise<RendererModule>

const builtInLoaders: Record<FileViewerKind, () => Promise<{ default: Component }>> = {
  image: () => import('./ImageRenderer.vue'),
  video: () => import('./VideoRenderer.vue'),
  audio: () => import('./AudioRenderer.vue'),
  pdf: () => import('./PdfRenderer.vue'),
  document: () => import('./DocxRenderer.vue'),
  spreadsheet: () => import('./XlsxRenderer.vue'),
  presentation: () => import('./PptxRenderer.vue'),
  markdown: () => import('./MarkdownRenderer.vue'),
  text: () => import('./TextRenderer.vue'),
  code: () => import('./TextRenderer.vue'),
  json: () => import('./TextRenderer.vue'),
  xml: () => import('./TextRenderer.vue'),
  html: () => import('./HtmlRenderer.vue'),
  csv: () => import('./CsvRenderer.vue'),
  subtitle: () => import('./SubtitleRenderer.vue'),
  archive: () => import('./ArchiveRenderer.vue'),
  epub: () => import('./EpubRenderer.vue'),
  font: () => import('./FontRenderer.vue'),
  unsupported: () => import('./UnsupportedRenderer.vue'),
}

const registeredLoaders = new Map<FileViewerKind, FileViewerRendererLoader>()

function unwrapModule(loaded: RendererModule): Component {
  return typeof loaded === 'object' && loaded !== null && 'default' in loaded
    ? loaded.default
    : loaded
}

/**
 * Register a global lazy renderer loader for a file kind. Per-instance
 * `renderers` props still take precedence over global registrations.
 */
export function registerFileViewerRenderer(
  kind: FileViewerKind,
  loader: FileViewerRendererLoader,
): void {
  registeredLoaders.set(kind, loader)
}

/** Remove a custom renderer registration and restore the built-in loader. */
export function unregisterFileViewerRenderer(kind: FileViewerKind): void {
  registeredLoaders.delete(kind)
}

/**
 * Load the renderer for a kind. Each renderer lives in its own dynamic chunk,
 * so previewing an image never downloads the Office or PDF code.
 */
export async function loadFileViewerRenderer(
  kind: FileViewerKind,
  customRenderers?: Partial<Record<FileViewerKind, FileViewerRendererComponent>>,
): Promise<Component> {
  const custom = customRenderers?.[kind]
  if (custom) return custom
  const loader = registeredLoaders.get(kind) ?? builtInLoaders[kind] ?? builtInLoaders.unsupported
  return unwrapModule(await loader())
}

/** Warm up a renderer chunk without mounting it. */
export function preloadFileViewerRenderer(kind: FileViewerKind): Promise<void> {
  const loader = registeredLoaders.get(kind) ?? builtInLoaders[kind]
  return loader ? loader().then(() => undefined) : Promise.resolve()
}

export const fileViewerRendererKinds = Object.keys(builtInLoaders) as FileViewerKind[]
