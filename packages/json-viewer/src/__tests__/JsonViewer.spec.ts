import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import JsonViewer from '../JsonViewer.vue'
import { formatJsonValue } from '../json'
import {
  buildJsonTree,
  collectInitialCollapsed,
  findSearchMatches,
  flattenJsonTree,
  parsePathBreadcrumbs,
  splitHighlightParts,
} from '../tree'
import type { JsonViewerExpose } from '../types'

function getVm(wrapper: ReturnType<typeof mount>): JsonViewerExpose {
  return wrapper.vm as unknown as JsonViewerExpose
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.classList.remove('dark')
  vi.restoreAllMocks()
})

describe('formatJsonValue', () => {
  it('formats objects and arrays', () => {
    expect(formatJsonValue({ a: 1, b: [2] })).toBe('{\n  "a": 1,\n  "b": [\n    2\n  ]\n}')
  })

  it('parses JSON strings and applies the requested indent', () => {
    expect(formatJsonValue('{"a":1}', 4)).toBe('{\n    "a": 1\n}')
  })

  it('keeps invalid JSON strings as-is', () => {
    expect(formatJsonValue('not json')).toBe('not json')
  })

  it('handles empty and circular values', () => {
    expect(formatJsonValue(undefined)).toBe('')

    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(formatJsonValue(circular)).toBe('{\n  "self": "[Circular]"\n}')
  })

  it('keeps shared non-circular references instead of marking them circular', () => {
    const shared = { id: 1 }
    expect(formatJsonValue({ first: shared, second: shared })).toBe(
      '{\n  "first": {\n    "id": 1\n  },\n  "second": {\n    "id": 1\n  }\n}',
    )
  })

  it('renders BigInt values instead of failing the whole document', () => {
    expect(formatJsonValue({ total: BigInt(42) })).toBe('{\n  "total": "42"\n}')
  })
})

describe('tree model helpers', () => {
  it('builds indexed tree with sorted keys, circular protection and shared refs', () => {
    const shared = { ok: true }
    const circular: Record<string, unknown> = { z: 1, a: shared, b: shared }
    circular.self = circular

    const doc = buildJsonTree(circular, true)
    expect(doc.mode).toBe('tree')
    expect(doc.root?.children?.map((child) => child.key)).toEqual(['a', 'b', 'self', 'z'])
    expect(doc.nodeMap.get('$.self')?.type).toBe('circular')
    expect(doc.nodeMap.get('$.a.ok')?.type).toBe('boolean')
    expect(doc.nodeMap.get('$.b.ok')?.type).toBe('boolean')
  })

  it('parses dot and bracket JSONPath breadcrumbs', () => {
    expect(parsePathBreadcrumbs('$.meta["special.key"][2].name')).toEqual([
      { label: '$', path: '$' },
      { label: 'meta', path: '$.meta' },
      { label: 'special.key', path: '$.meta["special.key"]' },
      { label: '[2]', path: '$.meta["special.key"][2]' },
      { label: 'name', path: '$.meta["special.key"][2].name' },
    ])
  })

  it('skips collapsed subtrees during flattening and auto-expands matches on search', () => {
    const doc = buildJsonTree({
      nested: {
        deep: {
          secret: 'needle',
        },
      },
    })
    const collapsed = collectInitialCollapsed(doc.root, 1)
    expect(collapsed.has('$.nested')).toBe(true)

    const collapsedFlat = flattenJsonTree(doc.root, collapsed)
    expect(collapsedFlat.rows.some((row) => row.node.path === '$.nested.deep.secret')).toBe(false)

    const search = findSearchMatches(doc.root, 'needle')
    const expandedFlat = flattenJsonTree(doc.root, collapsed, search)
    expect(expandedFlat.rows.some((row) => row.node.path === '$.nested.deep.secret')).toBe(true)
    expect(expandedFlat.matchRowIndices).toHaveLength(1)
  })

  it('splits text into highlighted segments safely without HTML injection', () => {
    expect(splitHighlightParts('<script>alert(1)</script>', 'script')).toEqual([
      { text: '<', highlighted: false },
      { text: 'script', highlighted: true },
      { text: '>alert(1)</', highlighted: false },
      { text: 'script', highlighted: true },
      { text: '>', highlighted: false },
    ])
  })

  it('estimates the exact compact JSON byte size', () => {
    const value = {
      name: 'Wuhu Vue UI',
      emoji: '🚀 中文',
      list: [1, 'two', null, true, undefined],
      nested: { 'quoted"key': 0.5, date: new Date(0) },
    }
    const expected = new TextEncoder().encode(JSON.stringify(value)).length
    expect(buildJsonTree(value).estimatedBytes).toBe(expected)
  })

  it('does not treat array indexes as searchable keys', () => {
    const doc = buildJsonTree({ items: [{ name: 'alpha' }, { name: 'beta' }] })
    expect(findSearchMatches(doc.root, '1').matchedPaths.size).toBe(0)
    expect(findSearchMatches(doc.root, 'name').matchedPaths.size).toBe(2)
  })
})

describe('JsonViewer', () => {
  const sample = {
    name: 'Wuhu Vue UI',
    stars: 1286,
    active: true,
    deprecated: null,
    homepage: 'https://github.com/yibird/wuhu-vue-ui',
    meta: {
      tags: ['vue3', 'typescript'],
    },
  }

  it('renders syntax-colored tree nodes without Monaco', () => {
    const wrapper = mount(JsonViewer, {
      props: {
        value: sample,
        height: 280,
        width: 520,
      },
    })

    expect(wrapper.classes()).toContain('w-json-viewer')
    expect(wrapper.attributes('style')).toContain('height: 280px')
    expect(wrapper.attributes('style')).toContain('width: 520px')
    expect(wrapper.find('.w-json-viewer__value--string').text()).toBe('"Wuhu Vue UI"')
    expect(wrapper.find('.w-json-viewer__value--number').text()).toBe('1286')
    expect(wrapper.find('.w-json-viewer__value--boolean').text()).toBe('true')
    expect(wrapper.find('.w-json-viewer__value--null').text()).toBe('null')
    expect(wrapper.find('.w-json-viewer__link').attributes('href')).toBe(sample.homepage)

    wrapper.unmount()
  })

  it('applies semantic classes and styles to component parts', async () => {
    const wrapper = mount(JsonViewer, {
      props: {
        value: sample,
        classes: {
          root: 'custom-root',
          toolbar: 'custom-toolbar',
          search: 'custom-search',
          searchInput: 'custom-input',
          actions: 'custom-actions',
          body: ['custom-body', { 'is-accent': true }],
          row: 'custom-row',
          gutter: 'custom-gutter',
          content: 'custom-content',
          status: 'custom-status',
          breadcrumbs: 'custom-breadcrumbs',
          stats: 'custom-stats',
          empty: 'custom-empty-wrap',
        },
        styles: {
          root: { borderRadius: '16px' },
          toolbar: { paddingInline: '16px' },
          search: { maxWidth: '400px' },
          searchInput: { fontSize: '14px' },
          actions: { gap: '6px' },
          body: { fontSize: '18px' },
          row: { letterSpacing: '0.02em' },
          gutter: { opacity: '0.75' },
          content: { fontWeight: '500' },
          status: { minHeight: '34px' },
          breadcrumbs: { gap: '4px' },
          stats: { gap: '12px' },
          empty: { minHeight: '180px' },
        },
      },
    })

    expect(wrapper.classes()).toContain('custom-root')
    expect(wrapper.attributes('style')).toContain('border-radius: 16px')
    expect(wrapper.get('.w-json-viewer__toolbar').classes()).toContain('custom-toolbar')
    expect(wrapper.get('.w-json-viewer__search').classes()).toContain('custom-search')
    expect(wrapper.get('.w-json-viewer__search').attributes('style')).toContain('max-width: 400px')
    expect(wrapper.get('.w-json-viewer__search-input').classes()).toContain('custom-input')
    expect(wrapper.get('.w-json-viewer__search-input').attributes('style')).toContain(
      'font-size: 14px',
    )
    expect(wrapper.get('.w-json-viewer__actions').classes()).toContain('custom-actions')
    expect(wrapper.get('.w-json-viewer__body').classes()).toEqual(
      expect.arrayContaining(['custom-body', 'is-accent']),
    )
    expect(wrapper.get('.w-json-viewer__body').attributes('style')).toContain('font-size: 18px')
    expect(wrapper.get('.w-json-viewer__row').classes()).toContain('custom-row')
    expect(wrapper.get('.w-json-viewer__gutter').classes()).toContain('custom-gutter')
    expect(wrapper.get('.w-json-viewer__content').classes()).toContain('custom-content')
    expect(wrapper.get('.w-json-viewer__status').classes()).toContain('custom-status')
    expect(wrapper.get('.w-json-viewer__breadcrumbs').classes()).toContain('custom-breadcrumbs')
    expect(wrapper.get('.w-json-viewer__stats').classes()).toContain('custom-stats')

    await wrapper.setProps({ value: undefined })
    expect(wrapper.get('.w-json-viewer__empty').classes()).toContain('custom-empty-wrap')
    expect(wrapper.get('.w-json-viewer__empty').attributes('style')).toContain('min-height: 180px')

    wrapper.unmount()
  })

  it('parses JSON strings and falls back to raw mode for invalid strings', async () => {
    const wrapper = mount(JsonViewer, {
      props: { value: '{"service":"gateway","ok":true}' },
    })

    expect(wrapper.find('.w-json-viewer__value--string').text()).toBe('"gateway"')
    expect(wrapper.find('.w-json-viewer__value--boolean').text()).toBe('true')

    await wrapper.setProps({ value: 'plain invalid\nmultiline text' })
    expect(wrapper.find('.w-json-viewer__raw').exists()).toBe(true)
    expect(wrapper.findAll('.w-json-viewer__row.is-raw')).toHaveLength(2)
    expect(wrapper.find('.w-json-viewer__raw-badge').text()).toBe('纯文本')

    wrapper.unmount()
  })

  it('renders empty state and custom empty slot when value is undefined or blank', () => {
    const defaultEmpty = mount(JsonViewer, {
      props: { value: undefined, emptyText: '无数据' },
    })
    expect(defaultEmpty.text()).toContain('无数据')
    defaultEmpty.unmount()

    const customEmpty = mount(JsonViewer, {
      props: { value: '   ' },
      slots: { empty: () => h('span', { class: 'custom-empty' }, 'Empty!') },
    })
    expect(customEmpty.find('.custom-empty').text()).toBe('Empty!')
    customEmpty.unmount()
  })

  it('toggles fold state via caret, inline preview and exposed methods', async () => {
    const wrapper = mount(JsonViewer, {
      props: { value: sample, expandDepth: 1 },
    })
    const vm = getVm(wrapper)

    // `$.meta` starts collapsed at expandDepth=1 with a clickable ellipsis
    expect(wrapper.find('[data-path="$.meta.tags"]').exists()).toBe(false)
    const previewBtn = wrapper.find('[data-path="$.meta"] .w-json-viewer__preview')
    expect(previewBtn.exists()).toBe(true)
    expect(previewBtn.text()).toBe('...')

    await previewBtn.trigger('click')
    expect(wrapper.find('[data-path="$.meta.tags"]').exists()).toBe(true)
    expect(wrapper.emitted('toggle')?.[0]).toEqual([{ path: '$.meta', expanded: true }])

    vm.collapseAll(1)
    await nextTick()
    expect(wrapper.find('[data-path="$.meta.tags"]').exists()).toBe(false)

    vm.expandAll()
    await nextTick()
    expect(wrapper.find('[data-path="$.meta.tags[0]"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('supports search with auto-expansion, match navigation and empty feedback', async () => {
    const wrapper = mount(JsonViewer, {
      props: { value: sample, expandDepth: 1 },
    })
    const vm = getVm(wrapper)

    vm.search('typescript')
    await nextTick()

    expect(wrapper.find('[data-path="$.meta.tags[1]"]').exists()).toBe(true)
    expect(wrapper.find('.w-json-viewer__search-count').text()).toBe('1/1')
    expect(wrapper.find('.w-json-viewer__mark').text()).toBe('typescript')

    vm.search('non-existent-token')
    await nextTick()
    expect(wrapper.find('.w-json-viewer__search-count').text()).toBe('0/0')
    expect(wrapper.text()).toContain('没有匹配的键或值')

    vm.search('')
    await nextTick()
    // Original fold state (expandDepth=1) is restored after clearing search
    expect(wrapper.find('[data-path="$.meta.tags"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('supports auto, light, dark and legacy vs/vs-dark themes with reactive toggling', async () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const wrapper = mount(JsonViewer, { props: { value: { a: 1 } } })
    await nextTick()
    const vm = getVm(wrapper)

    expect(wrapper.attributes('data-w-json-viewer-theme')).toBe('dark')
    expect(wrapper.classes()).not.toContain('is-dark')
    expect(wrapper.classes()).not.toContain('is-light')

    vm.toggleTheme()
    await nextTick()
    expect(wrapper.classes()).toContain('is-light')
    expect(wrapper.attributes('data-w-json-viewer-theme')).toBe('light')
    expect(wrapper.emitted('update:theme')?.[0]).toEqual(['light'])

    await wrapper.setProps({ theme: 'vs-dark' })
    expect(wrapper.classes()).toContain('is-dark')
    expect(wrapper.attributes('data-w-json-viewer-theme')).toBe('dark')

    await wrapper.setProps({ theme: 'vs' })
    expect(wrapper.classes()).toContain('is-light')
    expect(wrapper.attributes('data-w-json-viewer-theme')).toBe('light')

    wrapper.unmount()
  })

  it('truncates long strings and allows toggling full view', async () => {
    const longText = 'a'.repeat(200)
    const wrapper = mount(JsonViewer, {
      props: { value: { payload: longText }, maxStringLength: 40 },
    })

    const valueEl = wrapper.find('.w-json-viewer__value--string')
    expect(valueEl.text().length).toBeLessThan(60)
    expect(valueEl.text()).toContain('…')

    await wrapper.find('.w-json-viewer__more').trigger('click')
    expect(wrapper.find('.w-json-viewer__value--string').text()).toBe(JSON.stringify(longText))

    wrapper.unmount()
  })

  it('handles keyboard tree navigation and updates breadcrumb selection', async () => {
    const wrapper = mount(JsonViewer, {
      props: { value: { alpha: 1, beta: { gamma: 2 } }, expandDepth: 3 },
    })

    const body = wrapper.get('.w-json-viewer__body')
    await body.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('select')?.at(-1)?.[0]).toMatchObject({ path: '$.alpha', value: 1 })

    await body.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('select')?.at(-1)?.[0]).toMatchObject({ path: '$.beta' })

    // Left arrow collapses expanded $.beta
    await body.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.find('[data-path="$.beta.gamma"]').exists()).toBe(false)

    // Right arrow re-expands $.beta
    await body.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.find('[data-path="$.beta.gamma"]').exists()).toBe(true)

    // Keydown originating on nested controls must not navigate tree rows
    const selectionCount = wrapper.emitted('select')?.length ?? 0
    await wrapper.get('[data-path="$.beta"] .w-json-viewer__caret').trigger('keydown', {
      key: 'ArrowDown',
    })
    expect(wrapper.emitted('select')?.length ?? 0).toBe(selectionCount)

    // aria-activedescendant points at the selected row element
    const activeId = body.attributes('aria-activedescendant')
    expect(activeId).toBeTruthy()
    expect(wrapper.get(`[id="${activeId}"]`).attributes('data-path')).toBe('$.beta')

    wrapper.unmount()
  })

  it('distinguishes max depth truncation from circular references', () => {
    let deep: Record<string, unknown> = { leaf: true }
    for (let i = 0; i < 105; i += 1) {
      deep = { child: deep }
    }
    const doc = buildJsonTree(deep)
    const nodes = Array.from(doc.nodeMap.values())
    expect(nodes.some((n) => n.displayValue === '"[Max Depth]"')).toBe(true)
    expect(nodes.some((n) => n.displayValue === '"[Circular]"')).toBe(false)
  })

  it('copies formatted JSON and node values via clipboard and emits copy', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(window, 'isSecureContext', {
      value: true,
      configurable: true,
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const wrapper = mount(JsonViewer, {
      props: { value: { a: 1, label: 'hello' }, indent: 2 },
    })
    const vm = getVm(wrapper)

    expect(vm.getFormattedValue()).toBe('{\n  "a": 1,\n  "label": "hello"\n}')
    expect(vm.getValue()).toBe('{\n  "a": 1,\n  "label": "hello"\n}')

    const copiedAll = await vm.copy()
    await flushPromises()
    expect(copiedAll).toBe(true)
    expect(writeText).toHaveBeenCalledWith('{\n  "a": 1,\n  "label": "hello"\n}')
    expect(wrapper.emitted('copy')?.[0]).toEqual([
      { text: '{\n  "a": 1,\n  "label": "hello"\n}', path: '$' },
    ])

    const copiedLeaf = await vm.copy('$.label')
    await flushPromises()
    expect(copiedLeaf).toBe(true)
    expect(writeText).toHaveBeenLastCalledWith('hello')

    wrapper.unmount()
  })

  it('renders short primitive arrays inline with syntax highlighting while keeping long/nested arrays collapsible', () => {
    const wrapper = mount(JsonViewer, {
      props: {
        value: {
          tags: ['one', 'two', 'three'],
          mixed: [1, true, null],
          longList: [1, 2, 3, 4, 5, 6, 7],
          objects: [{ id: 1 }],
        },
        expandDepth: 1,
      },
    })

    const tagsRow = wrapper.get('[data-path="$.tags"]')
    expect(tagsRow.find('.w-json-viewer__caret').exists()).toBe(false)
    expect(tagsRow.find('.w-json-viewer__preview').exists()).toBe(false)
    expect(tagsRow.findAll('.w-json-viewer__value--string')).toHaveLength(3)
    expect(tagsRow.text()).toContain('"one","two","three"')

    const mixedRow = wrapper.get('[data-path="$.mixed"]')
    expect(mixedRow.find('.w-json-viewer__value--number').text()).toBe('1')
    expect(mixedRow.find('.w-json-viewer__value--boolean').text()).toBe('true')
    expect(mixedRow.find('.w-json-viewer__value--null').text()).toBe('null')

    // Arrays exceeding inline threshold or containing objects remain collapsible
    const longRow = wrapper.get('[data-path="$.longList"]')
    expect(longRow.find('.w-json-viewer__caret').exists()).toBe(true)
    expect(longRow.find('.w-json-viewer__preview').exists()).toBe(true)

    const objectsRow = wrapper.get('[data-path="$.objects"]')
    expect(objectsRow.find('.w-json-viewer__caret').exists()).toBe(true)
    expect(objectsRow.find('.w-json-viewer__preview').exists()).toBe(true)

    wrapper.unmount()
  })

  it('keeps user fold state across data refreshes and ignores toggles on inline arrays', async () => {
    const wrapper = mount(JsonViewer, {
      props: { value: { meta: { stars: 1, tags: ['a', 'b'] }, other: { x: 1 } }, expandDepth: 3 },
    })
    const vm = getVm(wrapper)

    vm.togglePath('$.meta')
    await nextTick()
    expect(wrapper.find('[data-path="$.meta.stars"]').exists()).toBe(false)

    await wrapper.setProps({ value: { meta: { stars: 2, tags: ['a', 'b'] }, other: { x: 2 } } })
    expect(wrapper.find('[data-path="$.meta.stars"]').exists()).toBe(false)
    expect(wrapper.find('[data-path="$.other.x"]').exists()).toBe(true)

    vm.expandAll()
    await nextTick()
    const toggleCount = wrapper.emitted('toggle')?.length ?? 0
    vm.togglePath('$.meta.tags')
    expect(wrapper.emitted('toggle')?.length ?? 0).toBe(toggleCount)

    wrapper.unmount()
  })

  it('handles large payloads efficiently without rendering collapsed children', () => {
    const items = Array.from({ length: 1000 }, (_, index) => ({
      id: index,
      name: `item-${index}`,
    }))
    const wrapper = mount(JsonViewer, {
      props: { value: { items }, expandDepth: 1 },
    })

    // Only root `{`, collapsed `items`, and closing `}` should be rendered initially
    expect(wrapper.findAll('.w-json-viewer__row')).toHaveLength(3)
    expect(wrapper.find('[data-path="$.items"] .w-json-viewer__preview').exists()).toBe(true)
    expect(wrapper.find('.w-json-viewer__meta').exists()).toBe(false)

    wrapper.unmount()
  })

  it('virtualizes large expanded payloads on initial render before ResizeObserver fires', () => {
    const items = Array.from({ length: 220 }, (_, index) => ({
      id: index,
      name: `item-${index}`,
    }))
    const wrapper = mount(JsonViewer, {
      props: { value: { items }, expandDepth: 5, height: 280 },
    })

    const rendered = wrapper.findAll('.w-json-viewer__row').length
    expect(rendered).toBeGreaterThan(0)
    expect(rendered).toBeLessThan(100)
    expect(wrapper.find('.w-json-viewer__canvas.is-virtual').exists()).toBe(true)
    wrapper.unmount()
  })

  it('allows collapsing search-expanded containers during search and restores pre-search folds on clear', async () => {
    const wrapper = mount(JsonViewer, {
      props: { value: sample, expandDepth: 1 },
    })
    const vm = getVm(wrapper)

    vm.search('typescript')
    await nextTick()
    expect(wrapper.find('[data-path="$.meta.tags[1]"]').exists()).toBe(true)

    await wrapper.get('[data-path="$.meta"] .w-json-viewer__caret').trigger('click')
    await nextTick()
    expect(wrapper.find('[data-path="$.meta.tags[1]"]').exists()).toBe(false)

    await wrapper.get('[data-path="$.meta"] .w-json-viewer__caret').trigger('click')
    await nextTick()
    expect(wrapper.find('[data-path="$.meta.tags[1]"]').exists()).toBe(true)

    vm.search('')
    await nextTick()
    expect(wrapper.find('[data-path="$.meta.tags"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('copies "undefined" for undefined array items', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(window, 'isSecureContext', {
      value: true,
      configurable: true,
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const wrapper = mount(JsonViewer, {
      props: { value: { list: [1, undefined] }, expandDepth: 3 },
    })
    const vm = getVm(wrapper)

    const ok = await vm.copy('$.list[1]')
    await flushPromises()
    expect(ok).toBe(true)
    expect(writeText).toHaveBeenLastCalledWith('undefined')
    wrapper.unmount()
  })
})
