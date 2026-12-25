<script setup lang="ts">
import { ref } from 'vue'
import { TiptapEditor } from '@wuhu-vue-ui/tiptap-editor'
import type { TiptapEditorToolId } from '@wuhu-vue-ui/tiptap-editor'

const content = ref(
  '<p>仅挂载<strong>核心格式</strong>工具，表格、图片、任务列表与打印等扩展不会在首屏加载。</p>',
)

const tools: TiptapEditorToolId[] = [
  'undo',
  'redo',
  'bold',
  'italic',
  'underline',
  'heading1',
  'heading2',
  'bullet-list',
  'ordered-list',
  'blockquote',
  'link',
]
</script>

<template>
  <TiptapEditor v-model:value="content" :tools="tools" :min-height="180" :max-height="320" />
</template>
