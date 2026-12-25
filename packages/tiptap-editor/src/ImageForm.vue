<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { sanitizeImageUrl } from './url'
import type { TiptapEditorImageUpload, TiptapEditorLabels } from './types'

const props = defineProps<{
  editor: Editor
  labels: TiptapEditorLabels
  uploadImage: TiptapEditorImageUpload
  accept: string
}>()

const emit = defineEmits<{
  close: []
  error: [error: Error, file: File | null]
}>()

const fileInput = ref<HTMLInputElement>()
const urlInput = ref<HTMLInputElement>()
const url = ref('')
const uploading = ref(false)
const message = ref('')
let cancelled = false
let currentUploadController: AbortController | null = null

function insertImage(src: string, alt = '') {
  if (cancelled || props.editor.isDestroyed || !props.editor.isEditable) return
  props.editor.chain().focus().setImage({ src, alt }).run()
}

function normalizeUrl(value: string): string | null {
  const candidate =
    /^(\/|\.\.?\/|#)/.test(value) || /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`
  return sanitizeImageUrl(candidate)
}

function openFilePicker() {
  fileInput.value?.click()
}

async function handleFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  currentUploadController?.abort()
  const controller = new AbortController()
  currentUploadController = controller

  uploading.value = true
  message.value = ''
  try {
    const src = await props.uploadImage(file, controller.signal)
    if (cancelled || controller.signal.aborted) return
    const safeSrc = sanitizeImageUrl(src)
    if (!safeSrc) throw new Error(props.labels.imageInvalidType)
    insertImage(safeSrc, file.name)
    emit('close')
  } catch (cause) {
    if (cancelled || controller.signal.aborted) return
    const error = cause instanceof Error ? cause : new Error(String(cause))
    message.value = error.message || props.labels.imageUploadFailed
    emit('error', error, file)
  } finally {
    if (currentUploadController === controller) {
      currentUploadController = null
      uploading.value = false
    }
  }
}

function applyUrl() {
  const value = url.value.trim()
  if (!value) {
    urlInput.value?.focus()
    return
  }

  const normalized = normalizeUrl(value)
  if (!normalized) {
    message.value = props.labels.imageInvalidType
    urlInput.value?.focus()
    return
  }

  message.value = ''
  insertImage(normalized)
  emit('close')
}

onMounted(() => {
  nextTick(() => urlInput.value?.focus())
})

onBeforeUnmount(() => {
  cancelled = true
  currentUploadController?.abort()
  currentUploadController = null
})
</script>

<template>
  <form class="w-tiptap-editor__popover w-tiptap-editor__subbar" @submit.prevent="applyUrl">
    <div class="w-tiptap-editor__popover-row">
      <input
        ref="fileInput"
        class="w-tiptap-editor__file-input"
        type="file"
        :accept="accept"
        tabindex="-1"
        @change="handleFile"
      />
      <button
        type="button"
        class="w-tiptap-editor__link-action"
        :disabled="uploading"
        @click="openFilePicker"
      >
        {{ uploading ? labels.imageUploading : labels.imageUpload }}
      </button>
      <span class="w-tiptap-editor__hint">{{ labels.imageHint }}</span>
    </div>

    <div class="w-tiptap-editor__popover-row">
      <input
        ref="urlInput"
        v-model="url"
        class="w-tiptap-editor__link-input"
        type="text"
        inputmode="url"
        :placeholder="labels.imageUrlPlaceholder"
        :aria-label="labels.imageUrlPlaceholder"
        @keydown.esc.prevent.stop="emit('close')"
      />
      <button type="submit" class="w-tiptap-editor__link-action is-primary">
        {{ labels.imageApply }}
      </button>
      <button
        type="button"
        class="w-tiptap-editor__link-action"
        :aria-label="labels.imageCancel"
        @click="emit('close')"
      >
        {{ labels.imageCancel }}
      </button>
    </div>

    <p v-if="message" class="w-tiptap-editor__error" role="alert">{{ message }}</p>
  </form>
</template>
