import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pluginLess } from '@rsbuild/plugin-less'
import { pluginVue } from '@rsbuild/plugin-vue'
import type { RspressPlugin } from '@rspress/core'
import { componentMetas } from '../../playground/src/docs/component-meta'

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))
const DOCS_ROOT = path.resolve(PLUGIN_DIR, '..')
const REPO_ROOT = path.resolve(DOCS_ROOT, '..')
const VUE_DEMO_COMPONENT_PATH = path.resolve(DOCS_ROOT, 'theme/VueDemo.tsx').replace(/\\/g, '/')
const SSG_STUB_LOADER_PATH = path.resolve(PLUGIN_DIR, 'vue-ssg-stub-loader.cjs')
const DEMO_BASE_LOADER_PATH = path.resolve(PLUGIN_DIR, 'vue-demo-base-loader.cjs')
const VUE_DEMO_COMPONENT_ALIAS = '__WuhuVueDemo__'
const PACKAGE_MANAGER_TABS_ALIAS = '__WuhuPackageManagerTabs__'
const DEMO_TAG_RE = /^<demo\s+[^>]*\bvue=(["'])([^"']+)\1[^>]*\/?>\s*$/
const PACKAGE_NAME_BY_SLUG = new Map(componentMetas.map((meta) => [meta.slug, meta.packageName]))

interface MdastNode {
  type: string
  depth?: number
  value?: string
  name?: string
  lang?: string
  meta?: string | null
  attributes?: Array<{
    type: string
    name?: string
    value?: unknown
  }>
  data?: Record<string, unknown>
  children?: MdastNode[]
}

interface VFileLike {
  path?: string
  history?: string[]
}

function buildWorkspaceSourceEntries(): Map<string, string> {
  const packagesDir = path.join(REPO_ROOT, 'packages')
  const entries = new Map<string, string>()

  if (!existsSync(packagesDir)) return entries

  for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const rootEntry = path.join(packagesDir, entry.name, 'index.ts')
    const srcEntry = path.join(packagesDir, entry.name, 'src', 'index.ts')
    const target = existsSync(rootEntry) ? rootEntry : existsSync(srcEntry) ? srcEntry : null
    if (target) {
      entries.set(entry.name, target)
    }
  }

  return entries
}

function createNamedImportNode(imported: string, local: string, source: string): MdastNode {
  return {
    type: 'mdxjsEsm',
    value: `import { ${imported} as ${local} } from ${JSON.stringify(source)}`,
    data: {
      estree: {
        type: 'Program',
        sourceType: 'module',
        body: [
          {
            type: 'ImportDeclaration',
            specifiers: [
              {
                type: 'ImportSpecifier',
                imported: { type: 'Identifier', name: imported },
                local: { type: 'Identifier', name: local },
              },
            ],
            source: {
              type: 'Literal',
              value: source,
              raw: JSON.stringify(source),
            },
          },
        ],
      },
    },
  }
}

function extractDemoVuePath(node: MdastNode): string | null {
  if (node.type === 'html' && typeof node.value === 'string') {
    const match = DEMO_TAG_RE.exec(node.value.trim())
    return match ? match[2] : null
  }

  if (node.type === 'mdxJsxFlowElement' && node.name === 'demo' && Array.isArray(node.attributes)) {
    const vueAttr = node.attributes.find(
      (attr) => attr.type === 'mdxJsxAttribute' && attr.name === 'vue',
    )
    if (typeof vueAttr?.value === 'string' && vueAttr.value.length > 0) {
      return vueAttr.value
    }
  }

  return null
}

function createVueDemoElement(
  importSpecifier: string,
  rawCode: string,
  fileName: string,
): MdastNode {
  return {
    type: 'mdxJsxFlowElement',
    name: VUE_DEMO_COMPONENT_ALIAS,
    attributes: [
      {
        type: 'mdxJsxAttribute',
        name: 'loader',
        value: {
          type: 'mdxJsxAttributeValueExpression',
          value: `() => import(${JSON.stringify(importSpecifier)})`,
          data: {
            estree: {
              type: 'Program',
              sourceType: 'module',
              body: [
                {
                  type: 'ExpressionStatement',
                  expression: {
                    type: 'ArrowFunctionExpression',
                    expression: true,
                    async: false,
                    params: [],
                    body: {
                      type: 'ImportExpression',
                      source: {
                        type: 'Literal',
                        value: importSpecifier,
                        raw: JSON.stringify(importSpecifier),
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      },
      {
        type: 'mdxJsxAttribute',
        name: 'rawCode',
        value: rawCode,
      },
      {
        type: 'mdxJsxAttribute',
        name: 'fileName',
        value: fileName,
      },
    ],
    children: [
      {
        type: 'code',
        lang: 'vue',
        meta: null,
        value: rawCode,
      },
    ],
  }
}

function createPackageManagerTabsNode(packageName: string): MdastNode {
  const commands: Record<string, string> = {
    pnpm: `pnpm add ${packageName}`,
    npm: `npm install ${packageName}`,
    yarn: `yarn add ${packageName}`,
    bun: `bun add ${packageName}`,
  }

  return {
    type: 'mdxJsxFlowElement',
    name: PACKAGE_MANAGER_TABS_ALIAS,
    attributes: [
      {
        type: 'mdxJsxAttribute',
        name: 'command',
        value: {
          type: 'mdxJsxAttributeValueExpression',
          value: JSON.stringify(commands),
          data: {
            estree: {
              type: 'Program',
              sourceType: 'module',
              body: [
                {
                  type: 'ExpressionStatement',
                  expression: {
                    type: 'ObjectExpression',
                    properties: Object.entries(commands).map(([key, value]) => ({
                      type: 'Property',
                      kind: 'init',
                      method: false,
                      shorthand: false,
                      computed: false,
                      key: { type: 'Identifier', name: key },
                      value: {
                        type: 'Literal',
                        value,
                        raw: JSON.stringify(value),
                      },
                    })),
                  },
                },
              ],
            },
          },
        },
      },
    ],
    children: [],
  }
}

function remarkComponentInstall() {
  return (tree: MdastNode, vfile: VFileLike) => {
    const filepath = vfile.path ?? vfile.history?.[0]
    if (!filepath || !Array.isArray(tree.children)) return

    const normalized = filepath.replace(/\\/g, '/')
    const match = /\/docs\/components\/([^/]+)\.md$/.exec(normalized)
    if (!match) return

    const packageName = PACKAGE_NAME_BY_SLUG.get(match[1])
    if (!packageName) return

    const headingNode: MdastNode = {
      type: 'heading',
      depth: 2,
      children: [{ type: 'text', value: '安装' }],
    }
    const tabsNode = createPackageManagerTabsNode(packageName)

    // Insert right before the first H2 so it sits beneath the H1 title and intro paragraph.
    const firstH2Index = tree.children.findIndex(
      (node) => node.type === 'heading' && typeof node.depth === 'number' && node.depth >= 2,
    )
    const insertIndex = firstH2Index === -1 ? tree.children.length : firstH2Index
    tree.children.splice(insertIndex, 0, headingNode, tabsNode)
    tree.children.unshift(
      createNamedImportNode(
        'PackageManagerTabs',
        PACKAGE_MANAGER_TABS_ALIAS,
        '@rspress/core/theme',
      ),
    )
  }
}

function remarkVueDemo() {
  return (tree: MdastNode, vfile: VFileLike) => {
    const filepath = vfile.path ?? vfile.history?.[0]
    if (!filepath || !Array.isArray(tree.children)) return

    const fileDir = path.dirname(filepath)
    let hasDemo = false

    const walk = (parent: MdastNode) => {
      if (!Array.isArray(parent.children)) return

      for (let index = 0; index < parent.children.length; index += 1) {
        const child = parent.children[index]
        const vueRelative = extractDemoVuePath(child)

        if (vueRelative) {
          const absPath = path.resolve(fileDir, vueRelative)
          if (!existsSync(absPath)) {
            throw new Error(
              `[wuhu:vue-demo] Demo file not found: ${vueRelative} (from ${filepath})`,
            )
          }

          const rawCode = readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n').trimEnd()
          const relImport = path.relative(fileDir, absPath).replace(/\\/g, '/')
          const importSpecifier = relImport.startsWith('.') ? relImport : `./${relImport}`
          const fileName = path.basename(absPath)

          parent.children[index] = createVueDemoElement(importSpecifier, rawCode, fileName)
          hasDemo = true
          continue
        }

        walk(child)
      }
    }

    walk(tree)

    if (hasDemo) {
      tree.children.unshift(
        createNamedImportNode('VueDemo', VUE_DEMO_COMPONENT_ALIAS, VUE_DEMO_COMPONENT_PATH),
      )
    }
  }
}

interface ResolveDataLike {
  request?: string
  context?: string
}

interface NormalModuleFactoryLike {
  hooks: {
    beforeResolve: {
      tap: (name: string, callback: (resolveData: ResolveDataLike | undefined) => void) => void
    }
  }
}

interface RspackCompilerLike {
  hooks: {
    normalModuleFactory: {
      tap: (name: string, callback: (nmf: NormalModuleFactoryLike) => void) => void
    }
  }
}

type PluginBuilderConfig = NonNullable<RspressPlugin['builderConfig']>

interface WatchFileEntry {
  options?: {
    ignored?: unknown
  }
}

export interface WuhuVueDemoOptions {
  base?: string
}

function normalizeBase(raw = '/'): string {
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}/` : '/'
}

function readPublicEntries(): { dirs: string[]; files: string[] } {
  const publicDir = path.join(DOCS_ROOT, 'public')
  const dirs: string[] = []
  const files: string[] = []

  if (!existsSync(publicDir)) return { dirs, files }

  for (const entry of readdirSync(publicDir, { withFileTypes: true })) {
    if (entry.isDirectory()) dirs.push(entry.name)
    else if (entry.isFile()) files.push(entry.name)
  }

  return { dirs, files }
}

export function pluginWuhuVueDemo(pluginOptions: WuhuVueDemoOptions = {}): RspressPlugin {
  const base = normalizeBase(pluginOptions.base)
  const workspaceEntries = buildWorkspaceSourceEntries()
  const publicEntries = readPublicEntries()
  const monacoEnvDocs = path.resolve(DOCS_ROOT, 'theme/monaco-env.ts')
  const ignoredWatchDirs = [
    path.join(DOCS_ROOT, 'node_modules'),
    path.join(DOCS_ROOT, 'dist'),
    path.join(DOCS_ROOT, 'doc_build'),
    path.join(DOCS_ROOT, '.rspress'),
    path.join(DOCS_ROOT, 'public'),
  ]

  return {
    name: 'wuhu:vue-demo',
    markdown: {
      remarkPlugins: [remarkVueDemo, remarkComponentInstall],
    },
    builderConfig: {
      plugins: [
        pluginLess(),
        {
          name: 'wuhu:docs-watch-fix',
          setup(api) {
            api.modifyRsbuildConfig((config: PluginBuilderConfig) => {
              const watchFiles = config.dev?.watchFiles as
                | WatchFileEntry
                | WatchFileEntry[]
                | undefined
              if (!watchFiles) return
              const entries = Array.isArray(watchFiles) ? watchFiles : [watchFiles]
              for (const entry of entries) {
                entry.options ??= {}
                const currentIgnored = entry.options.ignored
                const existing = Array.isArray(currentIgnored)
                  ? currentIgnored
                  : currentIgnored
                    ? [currentIgnored]
                    : []
                entry.options.ignored = [...existing, ...ignoredWatchDirs]
              }
            })
          },
        },
      ],
      performance: {
        buildCache: {
          cacheDirectory: path.resolve(
            REPO_ROOT,
            'node_modules/.cache/rspress',
            encodeURIComponent(base),
          ),
          buildDependencies: [fileURLToPath(import.meta.url), DEMO_BASE_LOADER_PATH],
        },
      },
      environments: {
        web: {
          plugins: [pluginVue()],
        },
      },
      tools: {
        rspack: {
          plugins: [
            {
              name: 'wuhu:workspace-and-monaco-resolver',
              apply(compiler: RspackCompilerLike) {
                compiler.hooks.normalModuleFactory.tap(
                  'wuhu:workspace-and-monaco-resolver',
                  (nmf: NormalModuleFactoryLike) => {
                    nmf.hooks.beforeResolve.tap(
                      'wuhu:workspace-and-monaco-resolver',
                      (resolveData: ResolveDataLike | undefined) => {
                        if (!resolveData?.request) return

                        const workspaceMatch = /^@wuhu-vue-ui\/([^/]+)$/.exec(resolveData.request)
                        if (workspaceMatch) {
                          const target = workspaceEntries.get(workspaceMatch[1])
                          if (target) {
                            resolveData.request = target
                            return
                          }
                        }

                        if (
                          resolveData.request === './monaco-env' &&
                          resolveData.context?.replace(/\\/g, '/').endsWith('/playground/src/demos')
                        ) {
                          resolveData.request = monacoEnvDocs
                        }
                      },
                    )
                  },
                )
              },
            },
          ],
        },
        bundlerChain(chain, { CHAIN_ID, environment }) {
          if (environment.name === 'web') {
            if (base !== '/') {
              chain.module
                .rule('wuhu-vue-demo-base')
                .enforce('pre')
                .test(/[\\/](?:docs[\\/]demos|playground[\\/]src[\\/]demos)[\\/].+\.vue$/)
                .use('wuhu-vue-demo-base-loader')
                .loader(DEMO_BASE_LOADER_PATH)
                .options({
                  base,
                  publicDirs: publicEntries.dirs,
                  publicFiles: publicEntries.files,
                })
            }

            chain.module
              .rule('wuhu-workspace-barrel-side-effects')
              .test(/[\\/]packages[\\/][^\\/]+[\\/](?:index\.ts|src[\\/]style[\\/].+\.less)$/)
              .sideEffects(true)

            chain.module.rule(CHAIN_ID.RULE.JS).resourceQuery({ not: [/[?&]url(?:&|=|$)/] })
            chain.module
              .rule('wuhu-asset-url')
              .resourceQuery(/[?&]url(?:&|=|$)/)
              .type('asset/resource')

            if (chain.plugins.has(CHAIN_ID.PLUGIN.REACT_FAST_REFRESH)) {
              chain.plugin(CHAIN_ID.PLUGIN.REACT_FAST_REFRESH).tap((options) => {
                const first = (options[0] ?? {}) as { exclude?: unknown }
                const prevExclude = first.exclude
                const existing = Array.isArray(prevExclude)
                  ? prevExclude
                  : prevExclude
                    ? [prevExclude]
                    : []
                first.exclude = [...existing, /node_modules/, /\.worker\./]
                options[0] = first
                return options
              })
            }
          }
          if (environment.name === 'node' || environment.name === 'node_md') {
            chain.module
              .rule('wuhu-vue-ssg-stub')
              .test(/\.vue$/)
              .use('wuhu-vue-ssg-stub-loader')
              .loader(SSG_STUB_LOADER_PATH)
          }
        },
      },
    },
  }
}
