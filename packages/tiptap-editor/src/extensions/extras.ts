import { Extension, Mark, type AnyExtension } from '@tiptap/core'

const Subscript = Mark.create({
  name: 'subscript',
  excludes: 'superscript',

  parseHTML() {
    return [{ tag: 'sub' }]
  },

  renderHTML() {
    return ['sub', 0]
  },

  addKeyboardShortcuts() {
    return {
      'Mod-,': () => this.editor.commands.toggleSubscript(),
    }
  },

  addCommands() {
    return {
      toggleSubscript:
        () =>
        ({ commands }) =>
          commands.toggleMark('subscript'),
    }
  },
})

const Superscript = Mark.create({
  name: 'superscript',
  excludes: 'subscript',

  parseHTML() {
    return [{ tag: 'sup' }]
  },

  renderHTML() {
    return ['sup', 0]
  },

  addKeyboardShortcuts() {
    return {
      'Mod-.': () => this.editor.commands.toggleSuperscript(),
    }
  },

  addCommands() {
    return {
      toggleSuperscript:
        () =>
        ({ commands }) =>
          commands.toggleMark('superscript'),
    }
  },
})

/**
 * Block-level indentation stored as an integer level and rendered as a
 * `margin-left` so the value survives HTML round-trips.
 */
const Indent = Extension.create({
  name: 'indent',

  addOptions() {
    return {
      types: ['paragraph', 'heading'],
      maxIndent: 6,
      stepEm: 1.5,
    }
  },

  addGlobalAttributes() {
    const { types, stepEm } = this.options

    return [
      {
        types,
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => {
              const margin = element.style.marginLeft
              const value = Number.parseFloat(margin)
              if (!Number.isFinite(value) || !margin.endsWith('em')) return 0
              return Math.max(0, Math.round(value / stepEm))
            },
            renderHTML: (attributes) => {
              const level = Number(attributes.indent)
              if (!Number.isFinite(level) || level <= 0) return {}
              return { style: `margin-left: ${level * stepEm}em` }
            },
          },
        },
      },
    ]
  },

  addCommands() {
    const { maxIndent } = this.options

    return {
      increaseIndent:
        () =>
        ({ editor, commands }) => {
          const type = editor.isActive('heading') ? 'heading' : 'paragraph'
          const level = Number(editor.getAttributes(type).indent ?? 0)
          if (level >= maxIndent) return false
          return commands.updateAttributes(type, { indent: level + 1 })
        },
      decreaseIndent:
        () =>
        ({ editor, commands }) => {
          const type = editor.isActive('heading') ? 'heading' : 'paragraph'
          const level = Number(editor.getAttributes(type).indent ?? 0)
          if (level <= 0) return false
          return commands.updateAttributes(type, { indent: level - 1 })
        },
    }
  },
})

export function createSubscriptExtension(): AnyExtension {
  return Subscript
}

export function createSuperscriptExtension(): AnyExtension {
  return Superscript
}

export function createIndentExtension(): AnyExtension {
  return Indent
}
