import path from 'node:path'
import { defineConfig } from '@rspress/core'
import { componentCategories, componentMetas } from '../playground/src/docs/component-meta'
import { pluginWuhuVueDemo } from './plugins/vue-demo-plugin'

const docsRoot = import.meta.dirname

function normalizeBase(raw = process.env.DOCS_BASE ?? '/'): string {
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}/` : '/'
}

const docsBase = normalizeBase()

const sidebarItems = [
  {
    text: '开始',
    items: [
      { text: '快速开始', link: '/guide/getting-started' },
      { text: '样式与 class', link: '/guide/styling' },
    ],
  },
  ...componentCategories.map((category) => ({
    text: category.title,
    items: componentMetas
      .filter((meta) => meta.category === category.id)
      .map((meta) => ({
        text: `${meta.name} · ${meta.title}`,
        link: `/components/${meta.slug}`,
      })),
  })),
]

export default defineConfig({
  base: docsBase,
  root: docsRoot,
  outDir: path.join(docsRoot, 'dist'),
  themeDir: path.join(docsRoot, 'theme'),
  lang: 'zh',
  title: 'Wuhu Vue UI',
  description: '为复杂业务而生的 Vue 3 组件库',
  head: [['meta', { name: 'color-scheme', content: 'light dark' }]],
  icon: '/favicon.svg',
  logo: '/logo.svg',
  logoText: 'Wuhu Vue UI',
  mediumZoom: false,
  llms: false,
  plugins: [pluginWuhuVueDemo({ base: docsBase })],
  route: {
    cleanUrls: true,
    extensions: ['.md', '.mdx'],
    exclude: ['demos/**/*', 'theme/**/*', 'plugins/**/*', 'dist/**/*'],
  },
  themeConfig: {
    lastUpdated: true,
    nav: [
      { text: '组件', link: '/components/scrollbar', activeMatch: '^/components/' },
      { text: '指南', link: '/guide/getting-started', activeMatch: '^/guide/' },
    ],
    sidebar: {
      '/guide/': sidebarItems,
      '/components/': sidebarItems,
    },
    footer: {
      message: '基于 Vue 3、TypeScript、Less 与设计令牌构建 · MIT Licensed · Wuhu Vue UI',
    },
  },
  builderConfig: {
    server: {
      host: '127.0.0.1',
      port: 9191,
    },
  },
})
