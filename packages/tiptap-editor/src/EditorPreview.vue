<script setup lang="ts">
import type { Extensions } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { watch } from 'vue'

const props = defineProps<{
  content: string
  label: string
  extensions: Extensions
}>()

const editor = useEditor({
  content: props.content,
  editable: false,
  extensions: props.extensions,
  editorProps: {
    attributes: {
      class: 'w-tiptap-editor__prosemirror',
      role: 'document',
      'aria-label': props.label,
      'aria-readonly': 'true',
    },
  },
})

let lastAppliedContent = props.content

watch(
  () => props.content,
  (content) => {
    const instance = editor.value
    if (!instance || content === lastAppliedContent) return
    lastAppliedContent = content
    instance.commands.setContent(content, { emitUpdate: false })
  },
)

watch(
  () => props.label,
  (label) => {
    const instance = editor.value
    if (!instance || instance.isDestroyed) return
    instance.view.dom.setAttribute('aria-label', label)
  },
)
</script>

<template>
  <EditorContent :editor="editor" />
</template>
