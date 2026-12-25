<template>
  <component
    :is="as"
    ref="rootRef"
    class="w-sliding-highlight"
    @pointerover="onPointerover"
    @pointerleave="onPointerleave"
  >
    <slot />
    <Transition name="w-sliding-highlight">
      <component
        :is="pillTag"
        v-if="hoveredElement"
        class="w-sliding-highlight__container"
        :class="classes?.container"
        :style="[pillStyle, styles?.container]"
        data-w-sliding-highlight-pill
        aria-hidden="true"
      >
        <span class="w-sliding-highlight__pill" :class="classes?.pill" :style="styles?.pill" />
      </component>
    </Transition>
  </component>
</template>

<script setup lang="ts">
import { useRaf } from '@wuhu-vue-ui/core'
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import type {
  SlidingHighlightInstance,
  SlidingHighlightProps,
  SlidingHighlightRect,
  SlidingHighlightSlots,
} from './types'

const props = withDefaults(defineProps<SlidingHighlightProps>(), {
  as: 'div',
  inset: 20,
})

defineSlots<SlidingHighlightSlots>()

const PILL_SELECTOR = '[data-w-sliding-highlight-pill]'

const rootRef = shallowRef<HTMLElement | null>(null)
const hoveredElement = shallowRef<HTMLElement | null>(null)
const rect = shallowRef<SlidingHighlightRect>({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
})

let resizeObserver: ResizeObserver | undefined
let mutationObserver: MutationObserver | undefined
let listeningWindow = false

/**
 * ul 容器内的高亮块必须渲染为 li，避免产生非法子元素
 */
const pillTag = computed(() => (props.as === 'ul' ? 'li' : 'div'))

/**
 * 高亮块几何直接写入内联样式,由 CSS transition 负责过渡
 */
const pillStyle = computed(() => ({
  transform: `translate3d(${rect.value.x}px, ${rect.value.y}px, 0)`,
  width: `${rect.value.width}px`,
  height: `${rect.value.height}px`,
}))

/**
 * 从事件目标向上查找根元素的直接子项，避免遍历整个列表
 */
const findItem = (target: EventTarget | null) => {
  const root = rootRef.value
  if (!root || !(target instanceof Element) || !root.contains(target)) {
    return null
  }

  let element: Element | null = target
  while (element && element !== root && element.parentElement !== root) {
    element = element.parentElement
  }

  if (!element || element === root) return null

  return element instanceof HTMLElement && !element.matches(PILL_SELECTOR) ? element : null
}

/**
 * 同步测量，保证高亮块首次渲染时就位于目标位置
 *
 * 高亮块绝对定位在根元素内并随内容一起滚动，
 * 因此需要把根元素自身的滚动偏移加回内容坐标。
 */
const measure = () => {
  const element = hoveredElement.value
  const root = rootRef.value
  if (!element || !root) return

  // The hovered item may have been removed from the list (conditional render,
  // virtual scrolling, etc.). Drop the highlight instead of measuring a node
  // that is no longer part of the root.
  if (!root.contains(element)) {
    clear()
    return
  }

  const inset = Number.isFinite(props.inset) ? props.inset : 20
  const itemRect = element.getBoundingClientRect()
  const rootRect = root.getBoundingClientRect()

  if (itemRect.width === 0 && itemRect.height === 0) {
    clear()
    return
  }
  // getBoundingClientRect 会包含祖先 transform 的缩放,而内联定位使用局部 px,
  // 因此先把视觉尺寸换算回未缩放坐标。
  const scaleX = root.offsetWidth > 0 && rootRect.width > 0 ? rootRect.width / root.offsetWidth : 1
  const scaleY =
    root.offsetHeight > 0 && rootRect.height > 0 ? rootRect.height / root.offsetHeight : 1
  // 绝对定位包含块是 padding box,clientLeft/clientTop 即根元素边框宽度,需从 border box 原点修正
  const offsetX = (itemRect.left - rootRect.left) / scaleX - root.clientLeft
  const offsetY = (itemRect.top - rootRect.top) / scaleY - root.clientTop

  rect.value = {
    x: offsetX - inset + root.scrollLeft,
    y: offsetY + root.scrollTop,
    width: Math.max(0, itemRect.width / scaleX + inset * 2),
    height: itemRect.height / scaleY,
  }
}

/**
 * 将测量合并到下一帧，避免 resize / scroll 重复布局计算
 */
const measureRaf = useRaf(measure)

const scheduleMeasure = () => {
  // Nothing to position until an item is hovered.
  if (!hoveredElement.value) return
  measureRaf.schedule()
}

/**
 * While a pill is visible, observe the root and every direct item so changes
 * to a sibling's size still reposition the pill even when neither the root nor
 * the active item changes size. Otherwise only the root is observed.
 */
const syncObservers = () => {
  if (!resizeObserver) return
  resizeObserver.disconnect()

  const root = rootRef.value
  if (!root) return
  resizeObserver.observe(root)

  if (!hoveredElement.value) return
  for (const child of Array.from(root.children)) {
    if (child instanceof HTMLElement && !child.matches(PILL_SELECTOR)) {
      resizeObserver.observe(child)
    }
  }
}

// Comments are the transition's placeholder for the pill, and the pill itself
// is positioned from the measured rect: neither affects item layout.
const isPillNode = (node: Node) =>
  node.nodeType === Node.COMMENT_NODE || (node instanceof Element && node.matches(PILL_SELECTOR))

const onWindowScroll = (event: Event) => {
  const root = rootRef.value
  if (!root || !hoveredElement.value) return
  const target = event.target
  if (target === root || target === document || (target instanceof Node && target.contains(root))) {
    scheduleMeasure()
  }
}

/**
 * Direct-child insertions/removals and reorders change item positions without
 * necessarily changing any observed box size. The pill's own mutations are
 * ignored to avoid a measure/render feedback loop.
 */
const syncWindowListeners = (active: boolean) => {
  if (typeof window === 'undefined') return
  if (active && !listeningWindow) {
    listeningWindow = true
    window.addEventListener('resize', scheduleMeasure, { passive: true })
    window.addEventListener('scroll', onWindowScroll, { passive: true, capture: true })
  } else if (!active && listeningWindow) {
    listeningWindow = false
    window.removeEventListener('resize', scheduleMeasure)
    window.removeEventListener('scroll', onWindowScroll, true)
  }
}

const handleMutations = (records: MutationRecord[]) => {
  if (!hoveredElement.value) return
  const relevant = records.some((record) =>
    [...record.addedNodes, ...record.removedNodes].some((node) => !isPillNode(node)),
  )
  if (!relevant) return

  syncObservers()
  scheduleMeasure()
}

const highlight = (element: HTMLElement) => {
  const root = rootRef.value
  if (!root || element === root || element.matches(PILL_SELECTOR) || !root.contains(element)) return

  if (element !== hoveredElement.value) {
    const wasHidden = hoveredElement.value === null
    hoveredElement.value = element
    if (wasHidden) {
      syncObservers()
      syncWindowListeners(true)
    }
  }

  measure()
}

const clear = () => {
  if (hoveredElement.value === null) return

  measureRaf.cancel()
  hoveredElement.value = null
  syncObservers()
  syncWindowListeners(false)
}

const onPointerover = (event: PointerEvent) => {
  /**
   * 指针落在子项之间的空隙时保持当前高亮，
   * 避免跨越间隙时闪动。
   */
  const item = findItem(event.target)
  if (!item || item === hoveredElement.value) return

  highlight(item)
}

const onPointerleave = clear

defineExpose<SlidingHighlightInstance>({ highlight, clear })

const bindMutationObserver = () => {
  mutationObserver?.disconnect()
  mutationObserver = undefined

  const root = rootRef.value
  if (root && typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver(handleMutations)
    mutationObserver.observe(root, { childList: true })
  }
}

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleMeasure)
    syncObservers()
  }

  bindMutationObserver()
})

watch(
  rootRef,
  (nextRoot, prevRoot) => {
    if (!prevRoot || nextRoot === prevRoot) return
    if (hoveredElement.value && (!nextRoot || !nextRoot.contains(hoveredElement.value))) {
      clear()
    }
    bindMutationObserver()
    syncObservers()
    if (hoveredElement.value) {
      measure()
    }
  },
  { flush: 'post' },
)

watch(
  () => props.inset,
  () => {
    if (hoveredElement.value) {
      measure()
    }
  },
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  mutationObserver?.disconnect()
  mutationObserver = undefined
  syncWindowListeners(false)
  measureRaf.cancel()
})
</script>
