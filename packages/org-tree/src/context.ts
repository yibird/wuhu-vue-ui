import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { OrgTreeClasses, OrgTreeKeys, OrgTreeNode, OrgTreeStyles } from './types'

export interface OrgTreeNodeEntry {
  node: OrgTreeNode
  key: string
  depth: number
  parent: OrgTreeNode | null
  hasChildren: boolean
}

export interface OrgTreeContext {
  keys: ComputedRef<Required<OrgTreeKeys>>
  expandedKeys: ComputedRef<ReadonlySet<string>>
  selectedKey: ComputedRef<string | null>
  focusKey: ComputedRef<string | null>
  collapsable: ComputedRef<boolean>
  disabled: ComputedRef<boolean>
  expandLabel: ComputedRef<string>
  collapseLabel: ComputedRef<string>
  draggingKey: Ref<string | null>
  dropKey: Ref<string | null>
  duplicateNodes: ComputedRef<WeakSet<OrgTreeNode>>
  classes: ComputedRef<OrgTreeClasses | undefined>
  styles: ComputedRef<OrgTreeStyles | undefined>
  onToggle: (node: OrgTreeNode) => void
  registerCard: (key: string, el: HTMLElement | null) => void
}

export const ORG_TREE_CONTEXT_KEY: InjectionKey<OrgTreeContext> = Symbol('w-org-tree-context')
