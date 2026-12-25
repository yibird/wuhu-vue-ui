import type { InjectionKey, Ref } from 'vue'
import type { ViewDirection, ViewSize } from './types'

export interface ViewContext {
  direction: Readonly<Ref<ViewDirection>>
  gap: Readonly<Ref<string>>
}

export const viewContextKey: InjectionKey<ViewContext> = Symbol('ViewContext')

/**
 * 将尺寸统一为 CSS 字符串：数字及纯数字字符串按像素处理，其余字符串原样返回
 * @param value 尺寸值
 * @returns CSS 尺寸
 */
export function toCssSize(value: ViewSize) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `${value}px` : '0px'
  }
  const size = String(value).trim()
  if (!size) return '0px'
  return /^-?\d*\.?\d+$/.test(size) ? `${size}px` : size
}

/** 尺寸是否为 0（`0`、`'0'`、`'0px'`、`'0%'` 等） */
export function isZeroCssSize(value: ViewSize) {
  return Number.parseFloat(toCssSize(value)) === 0
}

/** 取 CSS 尺寸的相反数，用于抵消父级 `gap` */
export function negateCssSize(value: string) {
  return `calc(-1 * ${value})`
}
