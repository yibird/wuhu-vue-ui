import { useControllableState } from '@wuhu-vue-ui/core'
import { computed, ref, shallowRef, watch } from 'vue'
import type { OrgTreeNodeEntry } from '../context'
import type { OrgTreeId, OrgTreeNode, OrgTreeProps } from '../types'
import {
  isUsableOrgTreeNode,
  nodeChildren,
  nodeId,
  nodeKey,
  normalizeKeys,
  orgTreeIdKey,
} from '../utils'

export interface UseOrgTreeIndexOptions {
  props: OrgTreeProps
  emitExpandKeys: (keys: OrgTreeId[]) => void
  emitSelectedKey: (key: OrgTreeId | null) => void
  emitExpand: (node: OrgTreeNode, expanded: boolean) => void
  emitExpandAll: (expanded: boolean) => void
}

function sameKeys(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false
  for (const key of a) {
    if (!b.has(key)) return false
  }
  return true
}

export function useOrgTreeIndex(options: UseOrgTreeIndexOptions) {
  const { props } = options
  const keys = computed(() => normalizeKeys(props.keys))
  const dataVersion = ref(0)
  const focusedKey = ref<string | null>(null)
  const cardRegistry = new Map<string, HTMLElement>()

  function registerCard(key: string, el: HTMLElement | null) {
    if (el) cardRegistry.set(key, el)
    else cardRegistry.delete(key)
  }

  function getCardElement(key: string): HTMLElement | undefined {
    const el = cardRegistry.get(key)
    return el?.isConnected ? el : undefined
  }

  const rawRootNodes = computed<OrgTreeNode[]>(() => {
    void dataVersion.value
    if (Array.isArray(props.data)) {
      return props.data.filter((node) => isUsableOrgTreeNode(node, keys.value))
    }
    return isUsableOrgTreeNode(props.data, keys.value) ? [props.data] : []
  })

  const indexState = computed(() => {
    void dataVersion.value
    const entries: OrgTreeNodeEntry[] = []
    const rootEntries: OrgTreeNodeEntry[] = []
    const byKey = new Map<string, OrgTreeNodeEntry>()
    const parentOf = new Map<string, OrgTreeNode | null>()
    const seen = new Set<string>()
    const currentKeys = keys.value

    function walk(
      nodes: OrgTreeNode[],
      depth: number,
      parent: OrgTreeNode | null,
      target: OrgTreeNodeEntry[],
    ) {
      for (const node of nodes) {
        if (!isUsableOrgTreeNode(node, currentKeys)) continue
        const key = nodeKey(node, currentKeys)
        if (seen.has(key)) continue
        seen.add(key)
        const childEntries: OrgTreeNodeEntry[] = []
        const entry: OrgTreeNodeEntry = {
          node,
          key,
          depth,
          parent,
          children: childEntries,
          hasChildren: false,
        }
        entries.push(entry)
        target.push(entry)
        byKey.set(key, entry)
        parentOf.set(key, parent)
        const rawChildren = nodeChildren(node, currentKeys)
        if (rawChildren.length > 0) {
          walk(rawChildren, depth + 1, node, childEntries)
          entry.hasChildren = childEntries.length > 0
        }
      }
    }

    walk(rawRootNodes.value, 0, null, rootEntries)
    return { entries, rootEntries, byKey, parentOf }
  })

  const allEntries = computed(() => indexState.value.entries)
  const visibleRootNodes = computed(() => indexState.value.rootEntries.map((entry) => entry.node))

  /* Expansion */
  const internalExpandKeys = shallowRef<Set<string>>(new Set())
  const expandControlled = computed(() => props.expandKeys !== undefined)
  const expandKeysSet = computed<ReadonlySet<string>>(() => {
    if (expandControlled.value) {
      return new Set((props.expandKeys ?? []).map((key) => orgTreeIdKey(key)))
    }
    return internalExpandKeys.value
  })

  let expansionInitialized = false
  let knownBranchKeys = new Set<string>()
  const explicitExpandState = new Map<string, boolean | undefined>()
  const pendingExpandKeys = new Set<string>()

  function serializeExpansion(set: ReadonlySet<string>): OrgTreeId[] {
    const currentKeys = keys.value
    const result: OrgTreeId[] = []
    for (const entry of allEntries.value) {
      if (set.has(entry.key)) result.push(nodeId(entry.node, currentKeys))
    }
    return result
  }

  function commitExpansion(next: Set<string>, notify = true) {
    if (expandControlled.value) {
      if (notify) options.emitExpandKeys(serializeExpansion(next))
      return
    }
    internalExpandKeys.value = next
    if (notify) options.emitExpandKeys(serializeExpansion(next))
  }

  function reconcileExpansion() {
    const entries = allEntries.value
    const currentBranchKeys = new Set<string>()
    for (const entry of entries) {
      if (entry.hasChildren) currentBranchKeys.add(entry.key)
    }

    if (expandControlled.value) {
      pendingExpandKeys.clear()
      expansionInitialized = true
      knownBranchKeys = currentBranchKeys
      return
    }

    const next = expansionInitialized
      ? new Set([...internalExpandKeys.value].filter((key) => currentBranchKeys.has(key)))
      : new Set<string>()
    const defaultLevel = props.defaultExpandLevel ?? 2
    const defaults = new Set((props.defaultExpandKeys ?? []).map((key) => orgTreeIdKey(key)))

    for (const entry of entries) {
      if (!entry.hasChildren) continue
      const explicit = typeof entry.node.expand === 'boolean' ? entry.node.expand : undefined

      if (!expansionInitialized || !knownBranchKeys.has(entry.key)) {
        if (pendingExpandKeys.delete(entry.key) || explicit === true) next.add(entry.key)
        else if (explicit !== false && (defaults.has(entry.key) || entry.depth < defaultLevel)) {
          next.add(entry.key)
        }
      } else {
        const previous = explicitExpandState.get(entry.key)
        if (explicit !== previous && explicit !== undefined) {
          if (explicit) next.add(entry.key)
          else next.delete(entry.key)
        }
      }

      explicitExpandState.set(entry.key, explicit)
    }

    for (const key of explicitExpandState.keys()) {
      if (!currentBranchKeys.has(key)) explicitExpandState.delete(key)
    }

    const byKey = indexState.value.byKey
    for (const key of pendingExpandKeys) {
      if (!byKey.has(key)) pendingExpandKeys.delete(key)
    }

    knownBranchKeys = currentBranchKeys
    expansionInitialized = true
    if (!sameKeys(internalExpandKeys.value, next)) internalExpandKeys.value = next
  }

  watch(allEntries, reconcileExpansion, { immediate: true })

  /** Depth-first visible entries and O(1) index map for roving keyboard focus. */
  const visibleState = computed(() => {
    const entries: OrgTreeNodeEntry[] = []
    const indexByKey = new Map<string, number>()
    const expanded = expandKeysSet.value
    const collapsable = props.collapsable

    const walk = (nodes: OrgTreeNodeEntry[]) => {
      for (const entry of nodes) {
        indexByKey.set(entry.key, entries.length)
        entries.push(entry)
        if (entry.hasChildren && (!collapsable || expanded.has(entry.key))) {
          walk(entry.children)
        }
      }
    }

    walk(indexState.value.rootEntries)
    return { entries, indexByKey }
  })

  const visibleEntries = computed(() => visibleState.value.entries)
  const visibleIndexByKey = computed(() => visibleState.value.indexByKey)

  const tabStopKey = computed(() => {
    const key = focusedKey.value
    if (key) {
      const entry = indexState.value.byKey.get(key)
      if (entry && !entry.node.disabled && visibleIndexByKey.value.has(key)) return key
    }
    return visibleEntries.value.find((entry) => !entry.node.disabled)?.key ?? null
  })

  function isExpanded(entry: OrgTreeNodeEntry): boolean {
    return !props.collapsable || expandKeysSet.value.has(entry.key)
  }

  function toggleNode(node: OrgTreeNode) {
    if (props.disabled || node.disabled || !props.collapsable) return
    const key = nodeKey(node, keys.value)
    const entry = indexState.value.byKey.get(key)
    if (!entry || !entry.hasChildren) return

    const expanded = !expandKeysSet.value.has(key)
    const next = new Set(expandKeysSet.value)
    if (expanded) next.add(key)
    else next.delete(key)

    commitExpansion(next)
    options.emitExpand(node, expanded)
  }

  function expandAll() {
    if (props.disabled || !props.collapsable) return
    const next = new Set<string>()
    for (const entry of allEntries.value) {
      if (entry.hasChildren) next.add(entry.key)
    }
    commitExpansion(next)
    options.emitExpandAll(true)
  }

  function collapseAll() {
    if (props.disabled || !props.collapsable) return
    commitExpansion(new Set())
    options.emitExpandAll(false)
  }

  function ensureParentExpanded(parent: OrgTreeNode) {
    const key = nodeKey(parent, keys.value)
    const parentEntry = indexState.value.byKey.get(key)
    if (!parentEntry) return
    if (parentEntry.hasChildren) {
      if (!expandKeysSet.value.has(key)) {
        const next = new Set(expandKeysSet.value)
        next.add(key)
        commitExpansion(next)
      }
      return
    }
    if (expandControlled.value) {
      if (!expandKeysSet.value.has(key)) {
        const next = new Set(expandKeysSet.value)
        next.add(key)
        commitExpansion(next)
      }
      return
    }
    pendingExpandKeys.add(key)
  }

  /* Selection */
  const { value: selectedKey, setValue: setSelectedKey } = useControllableState<OrgTreeId | null>({
    value: () => props.selectedKey,
    defaultValue: null,
    onChange: (value) => options.emitSelectedKey(value),
  })

  const selectedKeyString = computed(() => {
    const value = selectedKey.value
    return value === null || value === undefined ? null : orgTreeIdKey(value)
  })

  function selectNode(node: OrgTreeNode) {
    if (props.disabled || node.disabled) return
    const id = nodeId(node, keys.value)
    if (orgTreeIdKey(id) === selectedKeyString.value) return
    setSelectedKey(id)
  }

  function getNode(id: OrgTreeId): OrgTreeNode | undefined {
    return indexState.value.byKey.get(orgTreeIdKey(id))?.node
  }

  function bumpDataVersion() {
    dataVersion.value += 1
  }

  return {
    keys,
    indexState,
    allEntries,
    visibleRootNodes,
    visibleEntries,
    visibleIndexByKey,
    expandKeysSet,
    selectedKeyString,
    focusedKey,
    tabStopKey,
    isExpanded,
    commitExpansion,
    toggleNode,
    expandAll,
    collapseAll,
    ensureParentExpanded,
    selectNode,
    getNode,
    bumpDataVersion,
    registerCard,
    getCardElement,
  }
}
