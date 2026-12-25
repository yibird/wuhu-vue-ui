import { mergeAttributes, type AnyExtension } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import { sanitizeImageUrl } from '../url'

const SafeImage = Image.extend({
  parseHTML() {
    return [
      {
        tag: this.options.allowBase64 ? 'img[src]' : 'img[src]:not([src^="data:"])',
        getAttrs: (element) => {
          const src = sanitizeImageUrl(element.getAttribute('src'))
          if (!src) return false
          return {
            src,
            alt: element.getAttribute('alt'),
            title: element.getAttribute('title'),
            width: element.getAttribute('width'),
            height: element.getAttribute('height'),
          }
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const safeSrc = sanitizeImageUrl(HTMLAttributes.src)
    return [
      'img',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        src: safeSrc ?? undefined,
      }),
    ]
  },

  addCommands() {
    return {
      setImage:
        (options) =>
        ({ commands }) => {
          const safeSrc = sanitizeImageUrl(options.src)
          if (!safeSrc) return false
          return commands.insertContent({
            type: this.name,
            attrs: { ...options, src: safeSrc },
          })
        },
    }
  },
})

export function createImageExtension(): AnyExtension {
  return SafeImage.configure({
    allowBase64: true,
    HTMLAttributes: { class: 'w-tiptap-editor__image' },
  })
}
