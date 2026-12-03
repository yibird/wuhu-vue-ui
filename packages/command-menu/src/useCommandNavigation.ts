import {
  computed,
  nextTick,
  onScopeDispose,
  ref,
  watch,
  type ComponentPublicInstance,
  type ComputedRef,
  type Ref,
} from 'vue'
import { useKeyboardNavigation } from '@wuhu-vue-ui/core'
import type { SlidingHighlightInstance } from '@wuhu-vue-ui/sliding-highlight'
import type { CommandMenuItem, CommandMenuKey } from './types'

export interface UseCommandNavigationOptions {
  flatItems: ComputedRef<CommandMenuItem[]>
  enabledItems: ComputedRef<CommandMenuItem[]>
  optionIds: ComputedRef<Map<CommandMenuKey, string>>
  selectedValue: () => CommandMenuKey | undefined
  disabled: () => boolean
  composing: Ref<boolean>
  inputEl: () => HTMLInputElement | undefined
  listEl: () => HTMLElement | undefined
  slidingHighlight: () => SlidingHighlightInstance | null | undefined
  onSelect: (item: CommandMenuItem) => void
}

function resolveOptionElement(el: Element | ComponentPublicInstance | null): HTMLElement | null {
  if (el instanceof HTMLElement) return el
  if (el && '$el' in el && el.$el instanceof HTMLElement) return el.$el
  return null
}

export function useCommandNavigation(options: UseCommandNavigationOptions) {
  const hoveredKey = ref<CommandMenuKey | null>(null)
  const highlightIndex = ref<number | null>(null)
  let highlightFromHover = false
  const optionRefs = new Map<CommandMenuKey, HTMLElement>()

  const enabledIndexByKey = computed(() => {
    const map = new Map<CommandMenuKey, number>()
    const list = options.enabledItems.value
    for (let index = 0; index < list.length; index += 1) {
      map.set(list[index]!.key, index)
    }
    return map
  })

  const selectedIndex = computed(() => {
    const value = options.selectedValue()
    if (value === undefined) return -1
    return enabledIndexByKey.value.get(value) ?? -1
  })

  const highlightItem = computed<CommandMenuItem | null>(() => {
    const index = highlightIndex.value
    if (index === null) return null
    return options.enabledItems.value[index] ?? null
  })

  const highlightKey = computed(() => highlightItem.value?.key ?? null)

  const activeOptionId = computed(() =>
    highlightItem.value ? options.optionIds.value.get(highlightItem.value.key) : undefined,
  )

  function isItemDisabled(item: CommandMenuItem): boolean {
    return options.disabled() || Boolean(item.disabled)
  }

  function syncSlidingHighlight() {
    const sh = options.slidingHighlight()
    if (!sh) return
    const key = highlightKey.value
    const el = key !== null ? optionRefs.get(key) : undefined
    if (el) sh.highlight(el)
    else sh.clear()
  }

  function setHighlightIndex(index: number | null) {
    const length = options.enabledItems.value.length
    highlightIndex.value = index === null || index < 0 || index >= length ? null : index
    hoveredKey.value = null
    highlightFromHover = false
  }

  function handleItemHover(item: CommandMenuItem) {
    if (isItemDisabled(item)) {
      hoveredKey.value = null
      return
    }

    hoveredKey.value = item.key
    highlightFromHover = true
    const index = enabledIndexByKey.value.get(item.key)
    if (index !== undefined) highlightIndex.value = index
    syncSlidingHighlight()
  }

  function clearHover() {
    hoveredKey.value = null
    if (highlightFromHover) {
      highlightIndex.value = null
      highlightFromHover = false
    }
    void nextTick(syncSlidingHighlight)
  }

  function handleListMouseOver(event: MouseEvent) {
    const target = event.target as Element | null
    if (!target?.closest('[role="option"]')) clearHover()
  }

  function setOptionRef(el: Element | ComponentPublicInstance | null, key: CommandMenuKey) {
    const element = resolveOptionElement(el)
    if (element) optionRefs.set(key, element)
    else optionRefs.delete(key)
  }

  function scrollActiveIntoView() {
    const list = options.listEl()
    const key = highlightKey.value
    if (!list || key === null) return

    const option = optionRefs.get(key)
    if (!option) return

    // Reveal the group heading when scrolling up to the first item of a group.
    const previous = option.previousElementSibling
    const anchor =
      previous instanceof HTMLElement && previous.classList.contains('w-command-menu__group-label')
        ? previous
        : option

    const listRect = list.getBoundingClientRect()
    const optionRect = option.getBoundingClientRect()
    const anchorRect = anchor.getBoundingClientRect()

    if (optionRect.bottom > listRect.bottom) {
      list.scrollTop += optionRect.bottom - listRect.bottom
    } else if (anchorRect.top < listRect.top) {
      list.scrollTop -= listRect.top - anchorRect.top
    }
  }

  const listNavigation = useKeyboardNavigation<CommandMenuItem>({
    items: options.enabledItems,
    activeIndex: () => {
      if (highlightIndex.value !== null) return highlightIndex.value
      return selectedIndex.value >= 0 ? selectedIndex.value : null
    },
    loop: true,
    onHighlight: (index: number) => setHighlightIndex(index),
    onActivate: (item: CommandMenuItem) => options.onSelect(item),
    isComposing: () => options.composing.value,
  })

  function handleKeydown(event: KeyboardEvent) {
    if (options.disabled()) return
    if (event.isComposing || options.composing.value || event.keyCode === 229) return
    if (event.defaultPrevented) return

    const target = event.target
    if (
      target instanceof HTMLElement &&
      target !== options.inputEl() &&
      target.closest(
        'button, a, input, textarea, select, [role="button"], [contenteditable="true"]',
      )
    ) {
      return
    }

    if (listNavigation.handleKeydown(event)) {
      event.stopPropagation()
    }
  }

  function reset() {
    hoveredKey.value = null
    highlightIndex.value = null
    highlightFromHover = false
    options.slidingHighlight()?.clear()
  }

  watch(options.enabledItems, () => {
    if (highlightIndex.value === null) return
    setHighlightIndex(selectedIndex.value)
  })

  watch([highlightIndex, options.flatItems], async () => {
    if (highlightFromHover) return
    await nextTick()
    scrollActiveIntoView()
    syncSlidingHighlight()
  })

  watch(options.disabled, (isDisabled) => {
    if (isDisabled) reset()
  })

  onScopeDispose(() => {
    optionRefs.clear()
  })

  return {
    hoveredKey,
    highlightKey,
    activeOptionId,
    isItemDisabled,
    handleItemHover,
    clearHover,
    handleListMouseOver,
    handleKeydown,
    setOptionRef,
    reset,
  }
}
