<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { OrgTree } from '@wuhu-vue-ui/org-tree'
import type { OrgTreeId, OrgTreeMenuItem, OrgTreeNode } from '@wuhu-vue-ui/org-tree'

function createData(): OrgTreeNode[] {
  return [
    {
      id: 'company',
      label: 'Wuhu 科技',
      children: [
        {
          id: 'product',
          label: '产品中心',
          children: [
            { id: 'design', label: '体验设计组' },
            { id: 'plan', label: '产品规划组' },
          ],
        },
        {
          id: 'engineering',
          label: '研发中心',
          children: [
            { id: 'frontend', label: '前端团队' },
            { id: 'backend', label: '服务端团队' },
          ],
        },
        { id: 'operations', label: '运营中心' },
      ],
    },
  ]
}

const menuItems: OrgTreeMenuItem[] = [
  { label: '新增子部门', command: 'add' },
  { label: '标记重点部门', command: 'rename' },
  { label: '查看节点 ID', command: 'inspect' },
  { label: '删除节点', command: 'delete' },
]

const data = ref<OrgTreeNode[]>(createData())
const expandKeys = ref<OrgTreeId[]>(['company', 'product', 'engineering'])
const selectedKey = ref<OrgTreeId | null>(null)
const feedback = ref('在任意节点上点击鼠标右键，选择菜单项执行操作')

let seed = 1

function mapTree(
  nodes: OrgTreeNode[],
  transform: (node: OrgTreeNode) => OrgTreeNode | null,
): OrgTreeNode[] {
  const result: OrgTreeNode[] = []
  for (const node of nodes) {
    const next = transform(node)
    if (!next) continue
    result.push(
      next.children ? { ...next, children: mapTree(next.children, transform) } : { ...next },
    )
  }
  return result
}

function handleContextMenu(node: OrgTreeNode) {
  feedback.value = `已打开「${node.label}」的右键菜单`
}

function handleMenuClick(command: string, target: OrgTreeNode) {
  if (command === 'add') {
    const newId = `team-${seed++}`
    const newLabel = `新建小组 ${seed - 1}`
    data.value = mapTree(data.value, (node) => {
      if (node.id !== target.id) return node
      return {
        ...node,
        children: [...(node.children ?? []), { id: newId, label: newLabel }],
      }
    })
    if (!expandKeys.value.includes(target.id)) {
      expandKeys.value = [...expandKeys.value, target.id]
    }
    feedback.value = `已在「${target.label}」下新增「${newLabel}」`
    return
  }

  if (command === 'rename') {
    const tagged = target.label.endsWith(' ★')
    const nextLabel = tagged ? target.label.slice(0, -2) : `${target.label} ★`
    data.value = mapTree(data.value, (node) =>
      node.id === target.id ? { ...node, label: nextLabel } : node,
    )
    feedback.value = tagged ? `已取消「${nextLabel}」的重点标记` : `已标记「${nextLabel}」`
    return
  }

  if (command === 'inspect') {
    feedback.value = `节点「${target.label}」的 ID 为 ${target.id}`
    return
  }

  if (command === 'delete') {
    if (target.id === 'company') {
      feedback.value = '根节点「Wuhu 科技」不可删除'
      return
    }
    data.value = mapTree(data.value, (node) => (node.id === target.id ? null : node))
    if (selectedKey.value === target.id) selectedKey.value = null
    feedback.value = `已删除节点「${target.label}」`
  }
}

function reset() {
  seed = 1
  data.value = createData()
  expandKeys.value = ['company', 'product', 'engineering']
  selectedKey.value = null
  feedback.value = '数据已重置'
}
</script>

<template>
  <div class="org-context-demo">
    <div class="org-context-demo__toolbar">
      <span class="hint">右击任意节点打开菜单；支持方向键选择、Enter 触发与 Esc 关闭。</span>
      <Button @click="reset">重置数据</Button>
    </div>

    <OrgTree
      v-model:expand-keys="expandKeys"
      v-model:selected-key="selectedKey"
      :data="data"
      :context-menu="menuItems"
      :min-height="380"
      center
      @node-contextmenu="handleContextMenu"
      @menu-click="handleMenuClick"
    />

    <div class="org-context-demo__status">{{ feedback }}</div>
  </div>
</template>

<style scoped>
.org-context-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.org-context-demo__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;

  .hint {
    margin: 0;
  }
}

.org-context-demo__status {
  padding: 8px 12px;
  border: 1px solid var(--w-color-border);
  border-radius: var(--w-radius-md);
  background: var(--w-color-surface-subtle);
  color: var(--w-color-text-secondary);
  font-size: 12px;
}
</style>
