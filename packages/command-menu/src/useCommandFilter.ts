import { computed, watch, type Ref } from 'vue'
import type { CommandMenuFilter, CommandMenuItem, CommandMenuKey } from './types'

export interface CommandMenuDisplayGroup {
  key: string
  label?: string
  items: CommandMenuItem[]
}

const UNGROUPED_GROUP_KEY = '__w-command-menu-ungrouped__'
const ALL_ITEMS_GROUP_KEY = '__w-command-menu-all__'

function buildSearchHaystack(item: CommandMenuItem): string {
  let haystack = item.label
  if (item.description) haystack += `\n${item.description}`
  const keywords = item.keywords
  if (keywords && keywords.length > 0) {
    for (let index = 0; index < keywords.length; index += 1) {
      const kw = keywords[index]
      if (kw) haystack += `\n${kw}`
    }
  }
  return haystack.toLowerCase()
}

/**
 * Default matcher: every whitespace-separated token must appear somewhere in
 * the label, description, or keywords (case-insensitive).
 */
export function defaultCommandFilter(item: CommandMenuItem, search: string): boolean {
  const haystack = buildSearchHaystack(item)
  const tokens = search.split(/\s+/)
  for (let index = 0; index < tokens.length; index += 1) {
    if (!haystack.includes(tokens[index]!)) return false
  }
  return true
}

export interface UseCommandFilterOptions {
  items: () => CommandMenuItem[]
  query: Ref<string>
  filterable: () => boolean
  filter: () => CommandMenuFilter | undefined
  disabled: () => boolean
  uid: string
}

export function useCommandFilter(options: UseCommandFilterOptions) {
  const normalizedQuery = computed(() => options.query.value.trim().toLowerCase())

  const indexedItems = computed(() =>
    options.items().map((item) => ({
      item,
      haystack: buildSearchHaystack(item),
    })),
  )

  const filteredItems = computed<CommandMenuItem[]>(() => {
    const items = options.items()
    const query = normalizedQuery.value
    if (!options.filterable() || !query) return items

    const customFilter = options.filter()
    if (customFilter) {
      return items.filter((item) => customFilter(item, query))
    }

    const tokens = query.split(/\s+/)
    const indexed = indexedItems.value
    const result: CommandMenuItem[] = []
    for (let index = 0; index < indexed.length; index += 1) {
      const entry = indexed[index]!
      let matched = true
      for (let t = 0; t < tokens.length; t += 1) {
        if (!entry.haystack.includes(tokens[t]!)) {
          matched = false
          break
        }
      }
      if (matched) result.push(entry.item)
    }
    return result
  })

  const hasGroups = computed(() => filteredItems.value.some((item) => Boolean(item.group?.trim())))

  /**
   * Groups preserve first-appearance order. Ungrouped items are collected into
   * an anonymous bucket at the position of the first ungrouped item, and
   * duplicate group names intentionally merge.
   */
  const groups = computed<CommandMenuDisplayGroup[]>(() => {
    if (!hasGroups.value) {
      return [{ key: ALL_ITEMS_GROUP_KEY, items: filteredItems.value }]
    }

    const result: CommandMenuDisplayGroup[] = []
    const byKey = new Map<string, CommandMenuDisplayGroup>()

    for (const item of filteredItems.value) {
      const label = item.group?.trim()
      const key = label ? `group:${label}` : UNGROUPED_GROUP_KEY
      let group = byKey.get(key)

      if (!group) {
        group = { key, label: label || undefined, items: [] }
        byKey.set(key, group)
        result.push(group)
      }

      group.items.push(item)
    }

    return result
  })

  // Navigation operates on a single flattened sequence so group headings are
  // never keyboard stops and the cursor moves smoothly across groups.
  const flatItems = computed<CommandMenuItem[]>(() => groups.value.flatMap((group) => group.items))

  const enabledItems = computed<CommandMenuItem[]>(() =>
    options.disabled() ? [] : flatItems.value.filter((item) => !item.disabled),
  )

  const optionIds = computed(() => {
    const ids = new Map<CommandMenuKey, string>()
    flatItems.value.forEach((item, index) => {
      ids.set(item.key, `${options.uid}-option-${index}`)
    })
    return ids
  })

  const optionIndexes = computed(() => {
    const indexes = new Map<CommandMenuKey, number>()
    flatItems.value.forEach((item, index) => {
      indexes.set(item.key, index)
    })
    return indexes
  })

  // Warn about duplicate keys in development without throwing.
  watch(
    options.items,
    (items) => {
      if (!import.meta.env.DEV) return

      const seen = new Set<CommandMenuKey>()
      const duplicates = new Set<CommandMenuKey>()

      for (const item of items) {
        if (seen.has(item.key)) duplicates.add(item.key)
        else seen.add(item.key)
      }

      if (duplicates.size > 0) {
        // eslint-disable-next-line no-console
        console.warn(
          `[CommandMenu] Duplicate item key(s): ${[...duplicates]
            .map((key) => String(key))
            .join(', ')}. Keys must be unique for selection and ARIA to work correctly.`,
        )
      }
    },
    { immediate: true },
  )

  return {
    groups,
    flatItems,
    enabledItems,
    optionIds,
    optionIndexes,
  }
}
