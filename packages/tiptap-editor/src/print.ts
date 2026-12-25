import { sanitizeImageUrl, sanitizeUrl } from './url'

const PRINT_FORBIDDEN_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'base',
  'link',
  'meta',
  'form',
  'noscript',
  'template',
  'svg',
  'math',
])

const UNSAFE_PRINT_STYLE_PATTERN = /url\s*\(|expression\s*\(|@import|javascript:/i

const PRINT_STYLES = `
  body { margin: 0; padding: 24px; color: #0f172a; font: 14px/1.6 system-ui, sans-serif; }
  img, video { max-width: 100%; height: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 6px 8px; border: 1px solid #cbd5e1; vertical-align: top; }
  blockquote { margin: 0 0 12px; padding-left: 12px; border-left: 3px solid #cbd5e1; }
  pre { padding: 10px 12px; background: #f1f5f9; overflow-x: auto; }
  a { color: #5a54f9; }
`

function sanitizePrintTree(root: Element) {
  const elements = Array.from(root.querySelectorAll('*'))
  for (const el of elements) {
    const tag = el.tagName.toLowerCase()
    if (PRINT_FORBIDDEN_TAGS.has(tag)) {
      el.remove()
      continue
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (
        name.startsWith('on') ||
        name === 'srcdoc' ||
        name === 'formaction' ||
        name === 'xlink:href'
      ) {
        el.removeAttribute(attr.name)
        continue
      }
      if (name === 'style' && UNSAFE_PRINT_STYLE_PATTERN.test(attr.value)) {
        el.removeAttribute(attr.name)
        continue
      }
      if (name === 'href' || name === 'src' || name === 'poster' || name === 'action') {
        let safe: string | null = null
        if (name === 'src' && tag === 'img') {
          safe = sanitizeImageUrl(attr.value)
        } else if (name === 'poster' && tag === 'video') {
          safe = sanitizeImageUrl(attr.value)
        } else if (name === 'src' && tag === 'video') {
          safe = sanitizeUrl(attr.value, { allowDataPrefix: 'data:video/' })
        } else if (name === 'href' && tag === 'a') {
          safe = sanitizeUrl(attr.value, { allowMailtoTel: true })
        } else {
          safe = sanitizeUrl(attr.value)
        }
        if (safe === null) {
          el.removeAttribute(attr.name)
        } else {
          el.setAttribute(attr.name, safe)
        }
      }
    }
  }
}

export function printEditorContent(
  html: string,
  registerCleanup: (cleanup: () => void) => () => void,
) {
  if (typeof document === 'undefined') return

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.setAttribute('sandbox', 'allow-modals allow-same-origin')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const frameDocument = iframe.contentDocument
  const frameWindow = iframe.contentWindow
  if (!frameDocument || !frameWindow) {
    iframe.remove()
    return
  }

  const parsed = new DOMParser().parseFromString(html, 'text/html')
  sanitizePrintTree(parsed.body)

  const head = frameDocument.head
  head.textContent = ''
  const meta = frameDocument.createElement('meta')
  meta.setAttribute('charset', 'utf-8')
  const style = frameDocument.createElement('style')
  style.textContent = PRINT_STYLES
  head.append(meta, style)

  const body = frameDocument.body
  body.textContent = ''
  for (const node of Array.from(parsed.body.childNodes)) {
    body.appendChild(frameDocument.importNode(node, true))
  }

  let fallbackTimer: ReturnType<typeof setTimeout> | undefined
  let imgTimer: ReturnType<typeof setTimeout> | undefined
  let cleaned = false
  let printed = false
  let unregister: (() => void) | undefined

  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    if (fallbackTimer !== undefined) {
      clearTimeout(fallbackTimer)
      fallbackTimer = undefined
    }
    if (imgTimer !== undefined) {
      clearTimeout(imgTimer)
      imgTimer = undefined
    }
    frameWindow.removeEventListener('afterprint', cleanup)
    unregister?.()
    iframe.remove()
  }

  const triggerPrint = () => {
    if (cleaned || printed) return
    printed = true
    if (imgTimer !== undefined) {
      clearTimeout(imgTimer)
      imgTimer = undefined
    }
    fallbackTimer = setTimeout(cleanup, 60_000)
    frameWindow.focus()
    frameWindow.print()
  }

  unregister = registerCleanup(cleanup)
  frameWindow.addEventListener('afterprint', cleanup, { once: true })

  const pendingImages = Array.from(frameDocument.images).filter((img) => !img.complete)
  if (pendingImages.length === 0) {
    triggerPrint()
    return
  }

  let remaining = pendingImages.length
  const onImageSettled = () => {
    remaining -= 1
    if (remaining <= 0) triggerPrint()
  }
  for (const img of pendingImages) {
    img.addEventListener('load', onImageSettled, { once: true })
    img.addEventListener('error', onImageSettled, { once: true })
  }
  imgTimer = setTimeout(triggerPrint, 2000)
}
