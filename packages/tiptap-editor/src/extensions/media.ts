import { Node, mergeAttributes, type AnyExtension } from '@tiptap/core'
import { sanitizeImageUrl, sanitizeUrl } from '../url'

const Video = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      poster: { default: null },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'video[src]',
        getAttrs: (element) => {
          const src = sanitizeUrl(element.getAttribute('src'), { allowDataPrefix: 'data:video/' })
          if (!src) return false
          return {
            src,
            poster: sanitizeImageUrl(element.getAttribute('poster')),
          }
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const safeSrc = sanitizeUrl(HTMLAttributes.src, { allowDataPrefix: 'data:video/' })
    const safePoster = sanitizeImageUrl(HTMLAttributes.poster)
    const attrs: Record<string, unknown> = {
      ...HTMLAttributes,
      src: safeSrc ?? undefined,
      poster: safePoster ?? undefined,
    }
    return [
      'video',
      mergeAttributes(attrs, {
        controls: '',
        class: 'w-tiptap-editor__video',
      }),
    ]
  },

  addCommands() {
    return {
      setVideo:
        (src) =>
        ({ commands }) => {
          const safeSrc = sanitizeUrl(src, { allowDataPrefix: 'data:video/' })
          if (!safeSrc) return false
          return commands.insertContent({ type: 'video', attrs: { src: safeSrc } })
        },
    }
  },
})

const Attachment = Node.create({
  name: 'attachment',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      href: { default: null },
      name: { default: null },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'a[data-attachment]',
        getAttrs: (element) => {
          const href = sanitizeUrl(element.getAttribute('href'), { allowMailtoTel: true })
          if (!href) return false
          return {
            href,
            name: element.textContent,
          }
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const { name, href, ...attributes } = HTMLAttributes
    const safeHref = sanitizeUrl(href, { allowMailtoTel: true })
    const label =
      typeof name === 'string' && name.trim()
        ? name
        : String(safeHref ?? '')
            .split('/')
            .pop() || '附件'

    return [
      'a',
      mergeAttributes(attributes, {
        href: safeHref ?? undefined,
        'data-attachment': '',
        class: 'w-tiptap-editor__attachment',
        target: '_blank',
        rel: 'noopener noreferrer',
        download: label,
      }),
      label,
    ]
  },

  addCommands() {
    return {
      setAttachment:
        (attributes) =>
        ({ commands }) => {
          const safeHref = sanitizeUrl(attributes.href, { allowMailtoTel: true })
          if (!safeHref) return false
          return commands.insertContent({
            type: 'attachment',
            attrs: { ...attributes, href: safeHref },
          })
        },
    }
  },
})

export function createVideoExtension(): AnyExtension {
  return Video
}

export function createAttachmentExtension(): AnyExtension {
  return Attachment
}
