<script setup lang="ts">
import { Empty } from '@wuhu-vue-ui/empty'
import Icon from './Icon.vue'
import type {
  FileViewerErrorSlotProps,
  FileViewerMessages,
  FileViewerStateSlotProps,
  FileViewerStatus,
} from '../types'

defineProps<{
  status: FileViewerStatus
  error: Error | null
  showLoading: boolean
  isDraggingFile: boolean
  notice: { text: string; error: boolean } | null
  messages: FileViewerMessages['viewer']
  stateSlotProps: FileViewerStateSlotProps
}>()

const emit = defineEmits<{
  retry: []
}>()

defineSlots<{
  empty?: (props: FileViewerStateSlotProps) => unknown
  error?: (props: FileViewerErrorSlotProps) => unknown
  loading?: (props: FileViewerStateSlotProps) => unknown
}>()
</script>

<template>
  <div v-if="status === 'empty'" class="w-file-viewer__state">
    <slot name="empty" v-bind="stateSlotProps">
      <Empty :title="messages.empty" :description="messages.emptyHint" />
    </slot>
  </div>

  <div v-else-if="status === 'error' && error" class="w-file-viewer__state is-error">
    <slot name="error" :error="error" :retry="() => emit('retry')">
      <div class="w-file-viewer__state-icon">
        <Icon name="alert" :size="30" />
      </div>
      <h3>{{ messages.errorTitle }}</h3>
      <p>{{ messages.errorDescription }}</p>
      <details class="w-file-viewer__error-details">
        <summary>{{ error.name || messages.errorTitle }}</summary>
        <span>{{ error.message }}</span>
      </details>
      <button type="button" class="w-file-viewer__button is-primary" @click="emit('retry')">
        <Icon name="retry" :size="15" />
        {{ messages.retry }}
      </button>
    </slot>
  </div>

  <div v-if="showLoading" class="w-file-viewer__loading" role="status" aria-live="polite">
    <slot name="loading" v-bind="stateSlotProps">
      <span class="w-file-viewer__spinner" aria-hidden="true" />
      <span>{{ status === 'loading' ? messages.loading : messages.parsing }}</span>
    </slot>
  </div>

  <div v-if="isDraggingFile" class="w-file-viewer__drop-overlay" aria-hidden="true">
    <Icon name="file-viewer" :size="24" />
    <span>{{ messages.dropHint }}</span>
  </div>

  <Transition name="w-file-viewer-notice">
    <div
      v-if="notice"
      class="w-file-viewer__toast"
      :class="{ 'is-error': notice.error }"
      role="status"
      aria-live="polite"
    >
      {{ notice.text }}
    </div>
  </Transition>
</template>
