import { Comment, Fragment, Text, type VNode, type VNodeArrayChildren } from 'vue'
import type { TextAnimateBy, TextAnimatePreset, TextAnimateSegment } from './types'

const PRESET_CLASS_MAP: Record<TextAnimatePreset, string> = {
  fadeIn: 'fade-in',
  blurIn: 'blur-in',
  blurInUp: 'blur-in-up',
  blurInDown: 'blur-in-down',
  slideUp: 'slide-up',
  slideDown: 'slide-down',
  slideLeft: 'slide-left',
  slideRight: 'slide-right',
  scaleUp: 'scale-up',
  scaleDown: 'scale-down',
}

export function getPresetClassSuffix(preset: TextAnimatePreset): string {
  return PRESET_CLASS_MAP[preset] ?? 'fade-in'
}

function collectVNodeText(children: VNodeArrayChildren | VNode[] | undefined, parts: string[]) {
  if (!children) return

  for (const child of children) {
    if (child == null || typeof child === 'boolean') continue
    if (typeof child === 'string' || typeof child === 'number') {
      parts.push(String(child))
      continue
    }
    if (Array.isArray(child)) {
      collectVNodeText(child, parts)
      continue
    }
    if (child.type === Comment) continue
    if (child.type === Text) {
      if (typeof child.children === 'string') parts.push(child.children)
      continue
    }
    if (child.type === 'br') {
      parts.push('\n')
      continue
    }
    if (child.type === Fragment && Array.isArray(child.children)) {
      collectVNodeText(child.children, parts)
      continue
    }
    if (typeof child.children === 'string') {
      parts.push(child.children)
    } else if (Array.isArray(child.children)) {
      collectVNodeText(child.children, parts)
    }
  }
}

/**
 * Extracts plain text from Vue slot VNodes, converting `<br>` elements into
 * newlines and trimming outer template indentation.
 */
export function extractSlotText(vnodes: VNode[] | undefined): string {
  if (!vnodes || vnodes.length === 0) return ''
  const parts: string[] = []
  collectVNodeText(vnodes, parts)
  return parts
    .join('')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .trim()
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

function splitGraphemes(text: string): string[] {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (item) => item.segment)
  }
  return Array.from(text)
}

/**
 * Splits a string into structured tokens for rendering and stagger calculation.
 * Preserves whitespace and line breaks so text wraps naturally.
 */
export function splitTextSegments(rawText: string, by: TextAnimateBy): TextAnimateSegment[] {
  const normalized = rawText.replace(/\r\n?/g, '\n')
  if (normalized.length === 0) return []

  if (by === 'text') {
    return [
      {
        key: 'text-0',
        text: normalized,
        kind: 'segment',
        animateIndex: 0,
      },
    ]
  }

  if (by === 'line') {
    return normalized.split('\n').map((line, index) => ({
      key: `line-${index}`,
      text: line.length === 0 ? '\u00A0' : line,
      kind: 'segment',
      animateIndex: index,
    }))
  }

  const tokens: TextAnimateSegment[] = []
  let animateIndex = 0

  if (by === 'word') {
    const parts = normalized.split(/(\n|[ \t\f\v]+)/)
    parts.forEach((part, index) => {
      if (part.length === 0) return
      if (part === '\n') {
        tokens.push({ key: `br-${index}`, text: '\n', kind: 'break', animateIndex: -1 })
      } else if (/^[ \t\f\v]+$/.test(part)) {
        tokens.push({ key: `sp-${index}`, text: part, kind: 'space', animateIndex: -1 })
      } else {
        tokens.push({
          key: `word-${index}`,
          text: part,
          kind: 'segment',
          animateIndex: animateIndex++,
        })
      }
    })
    return tokens
  }

  // `by === 'character'`
  const graphemes = splitGraphemes(normalized)
  graphemes.forEach((char, index) => {
    if (char === '\n') {
      tokens.push({ key: `br-${index}`, text: '\n', kind: 'break', animateIndex: -1 })
    } else if (/^[ \t\f\v]+$/.test(char)) {
      tokens.push({ key: `sp-${index}`, text: char, kind: 'space', animateIndex: -1 })
    } else {
      tokens.push({
        key: `char-${index}`,
        text: char,
        kind: 'segment',
        animateIndex: animateIndex++,
      })
    }
  })

  return tokens
}

export interface TextAnimateTiming {
  delaySeconds: number
  staggerSeconds: number
  itemDurationSeconds: number
  totalDurationMs: number
}

function clampNonNegative(value: number, fallback = 0): number {
  return Number.isFinite(value) ? Math.max(0, value) : fallback
}

/**
 * Computes delay, per-segment stagger, individual segment duration, and total
 * completion time in milliseconds.
 */
export function computeTextAnimateTiming(
  segmentCount: number,
  delay: number,
  duration: number,
  stagger?: number,
): TextAnimateTiming {
  const delaySeconds = clampNonNegative(delay, 0)
  const durationSeconds = clampNonNegative(duration, 0.3)

  if (segmentCount <= 0) {
    return {
      delaySeconds,
      staggerSeconds: 0,
      itemDurationSeconds: 0,
      totalDurationMs: 0,
    }
  }

  if (segmentCount === 1) {
    return {
      delaySeconds,
      staggerSeconds: 0,
      itemDurationSeconds: durationSeconds,
      totalDurationMs: Math.round((delaySeconds + durationSeconds) * 1000),
    }
  }

  const hasExplicitStagger = stagger !== undefined
  const staggerSeconds = hasExplicitStagger
    ? clampNonNegative(stagger, 0)
    : durationSeconds / segmentCount

  const itemDurationSeconds = hasExplicitStagger
    ? durationSeconds
    : durationSeconds <= 0.3
      ? durationSeconds
      : Math.min(0.6, Math.max(0.3, durationSeconds * 0.5))

  const lastStartSeconds = delaySeconds + staggerSeconds * (segmentCount - 1)
  const totalDurationMs = Math.round((lastStartSeconds + itemDurationSeconds) * 1000)

  return {
    delaySeconds,
    staggerSeconds,
    itemDurationSeconds,
    totalDurationMs,
  }
}

export function serializeThreshold(value: number | number[]): string {
  return Array.isArray(value) ? value.join(',') : String(value)
}
