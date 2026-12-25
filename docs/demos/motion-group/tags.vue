<script setup lang="ts">
import { ref } from 'vue'
import { Button, Tag } from 'antdv-next'
import { MotionGroup } from '@wuhu-vue-ui/motion-group'
import './demo.less'

interface Tag {
  id: number
  label: string
}

const palette = ['Vue', 'TypeScript', 'Vite', 'Less', 'Vitest', 'Pinia', 'Vue Router', 'ESLint']
const createTags = (): Tag[] =>
  palette.slice(0, 4).map((label, index) => ({ id: index + 1, label }))

const tags = ref<Tag[]>(createTags())
let nextId = tags.value.length + 1

function addTag() {
  const label = palette[nextId % palette.length]!
  tags.value = [...tags.value, { id: nextId, label }]
  nextId += 1
}

function removeTag(id: number) {
  tags.value = tags.value.filter((tag) => tag.id !== id)
}

function resetTags() {
  tags.value = createTags()
  nextId = tags.value.length + 1
}

function shuffle() {
  const next = [...tags.value]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1))
    const current = next[index]!
    next[index] = next[target]!
    next[target] = current
  }
  tags.value = next
}
</script>

<template>
  <div class="sortable-demo">
    <div class="sortable-demo__controls">
      <div class="sortable-demo__actions">
        <Button @click="addTag">添加标签</Button>
        <Button @click="shuffle">打乱顺序</Button>
        <Button @click="resetTags">重置</Button>
      </div>
      <span class="hint">animation="slide-up" · 新增与删除同样带有进出场动画</span>
    </div>

    <MotionGroup
      animation="slide-up"
      :duration="260"
      :move-duration="320"
      appear
      tag="div"
      class="sortable-tags"
    >
      <Tag
        v-for="tag in tags"
        :key="tag.id"
        closable
        class="sortable-tag"
        @close="removeTag(tag.id)"
      >
        {{ tag.label }}
      </Tag>
    </MotionGroup>
  </div>
</template>
