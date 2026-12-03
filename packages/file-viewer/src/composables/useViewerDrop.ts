import { ref } from 'vue'

function hasFilePayload(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

export function useViewerDrop(onFileDrop: (file: File) => void) {
  const isDraggingFile = ref(false)
  let dragDepth = 0

  function handleDragEnter(event: DragEvent) {
    if (!hasFilePayload(event)) return
    event.preventDefault()
    dragDepth += 1
    isDraggingFile.value = true
  }

  function handleDragOver(event: DragEvent) {
    if (!hasFilePayload(event)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    isDraggingFile.value = true
  }

  function handleDragLeave() {
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) isDraggingFile.value = false
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    dragDepth = 0
    isDraggingFile.value = false
    const file = event.dataTransfer?.files?.[0]
    if (file) onFileDrop(file)
  }

  return {
    isDraggingFile,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  }
}
