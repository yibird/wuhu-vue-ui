import { onBeforeUnmount, ref } from 'vue'
import { toRendererError } from '../core/errors'
import { blobToArrayBuffer, decodeText } from '../core/format'
import type { FileViewerRendererProps } from '../types'

export interface UseTextSourceOptions {
  /** Maximum number of bytes to decode per load. */
  maxBytes: () => number
  /** Localized prefix used when reading fails. */
  errorMessage: () => string
  onReady?: () => void
  onError?: (error: Error) => void
}

function isUtf16Bom(bytes: Uint8Array): boolean {
  return (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)
}

function trimIncompleteUtf8Tail(bytes: Uint8Array): Uint8Array {
  const len = bytes.length
  if (len === 0 || isUtf16Bom(bytes)) return bytes
  const last = bytes[len - 1]!
  if ((last & 0x80) === 0) return bytes

  let start = len - 1
  let contCount = 0
  while (start > 0 && contCount < 3 && (bytes[start]! & 0xc0) === 0x80) {
    start -= 1
    contCount += 1
  }

  const lead = bytes[start]!
  const expectedLength =
    (lead & 0xe0) === 0xc0 ? 2 : (lead & 0xf0) === 0xe0 ? 3 : (lead & 0xf8) === 0xf0 ? 4 : 0

  if (expectedLength > 0 && len - start < expectedLength) {
    return bytes.subarray(0, start)
  }
  return bytes
}

/**
 * Shared blob → byte limit → text decoding pipeline for text-like renderers.
 * Keeps truncation, BOM handling and error wrapping consistent.
 */
export function useTextSource(props: FileViewerRendererProps, options: UseTextSourceOptions) {
  const text = ref('')
  const truncated = ref(false)
  const loaded = ref(false)
  let disposed = false
  let loadToken = 0

  async function load(limit = options.maxBytes()): Promise<string> {
    const token = ++loadToken
    try {
      const blob = await props.source.getBlob()
      if (disposed || token !== loadToken) return text.value
      const clipped = Number.isFinite(limit) && blob.size > limit
      const sliceEnd = clipped ? Math.max(0, Math.floor(limit)) : blob.size
      const buffer = await blobToArrayBuffer(clipped ? blob.slice(0, sliceEnd) : blob)
      if (disposed || token !== loadToken) return text.value

      const payload = clipped ? trimIncompleteUtf8Tail(new Uint8Array(buffer)) : buffer
      text.value = decodeText(payload)
      truncated.value = clipped
      loaded.value = true
      options.onReady?.()
      return text.value
    } catch (cause) {
      if (!disposed && token === loadToken) {
        options.onError?.(toRendererError(options.errorMessage(), cause))
      }
      return text.value
    }
  }

  async function loadFull(): Promise<string> {
    return load(Number.POSITIVE_INFINITY)
  }

  onBeforeUnmount(() => {
    disposed = true
    loadToken += 1
  })

  return { text, truncated, loaded, load, loadFull }
}
