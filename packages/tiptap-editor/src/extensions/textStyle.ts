import { Extension, type Extensions } from '@tiptap/core'
import { Color, TextStyle } from '@tiptap/extension-text-style'

const SAFE_FONT_SIZE_PATTERN = /^\d+(\.\d+)?(px|em|rem|%)$/
const UNSAFE_STYLE_PATTERN = /[;{}]|url\s*\(/i

function sanitizeFontFamily(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || UNSAFE_STYLE_PATTERN.test(trimmed)) return null
  return trimmed
}

function sanitizeFontSize(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || UNSAFE_STYLE_PATTERN.test(trimmed) || !SAFE_FONT_SIZE_PATTERN.test(trimmed)) {
    return null
  }
  return trimmed
}

/**
 * Adds `fontFamily` to the `textStyle` mark without an extra runtime package.
 */
const FontFamily = Extension.create({
  name: 'fontFamily',

  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          fontFamily: {
            default: null,
            parseHTML: (element) => sanitizeFontFamily(element.style.fontFamily),
            renderHTML: (attributes) => {
              const fontFamily = sanitizeFontFamily(attributes.fontFamily)
              if (!fontFamily) return {}
              return { style: `font-family: ${fontFamily}` }
            },
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      setFontFamily:
        (fontFamily) =>
        ({ chain }) => {
          const safe = sanitizeFontFamily(fontFamily)
          if (!safe) return false
          return chain().setMark('textStyle', { fontFamily: safe }).run()
        },
      unsetFontFamily:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontFamily: null }).removeEmptyTextStyle().run(),
    }
  },
})

/**
 * Adds `fontSize` to the `textStyle` mark without an extra runtime package.
 */
const FontSize = Extension.create({
  name: 'fontSize',

  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => sanitizeFontSize(element.style.fontSize),
            renderHTML: (attributes) => {
              const fontSize = sanitizeFontSize(attributes.fontSize)
              if (!fontSize) return {}
              return { style: `font-size: ${fontSize}` }
            },
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      setFontSize:
        (fontSize) =>
        ({ chain }) => {
          const safe = sanitizeFontSize(fontSize)
          if (!safe) return false
          return chain().setMark('textStyle', { fontSize: safe }).run()
        },
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
    }
  },
})

export function createTextStyleExtensions(): Extensions {
  return [TextStyle, Color, FontFamily, FontSize]
}
