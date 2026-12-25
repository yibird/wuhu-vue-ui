import { computed, nextTick, ref, watch, type ComputedRef, type Ref } from 'vue'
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

export function useCommandNavigation(options: UseCommandNavigationOptions) {
  const hoveredKey = ref<CommandMenuKey | null>(null)
  const highlightIndex = ref<number | null>(null)
  let highlightFromHover = false

  function getOptionElement(key: CommandMenuKey): HTMLElement | null {
    const id = options.optionIds.value.get(key)
    const list = options.listEl()
    if (!id || !list) return null
    return list.querySelector<HTMLElement>(`[id="${id}"]`)
  }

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
    const el = key !== null ? getOptionElement(key) : null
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
      if (highlightFromHover) {
        highlightIndex.value = null
        highlightFromHover = false
      }
      syncSlidingHighlight()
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

  function scrollActiveIntoView() {
    const list = options.listEl()
    const key = highlightKey.value
    if (!list || key === null) return

    const option = getOptionElement(key)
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

  watch(options.enabledItems, (_next, prev) => {
    if (highlightIndex.value === null) return
    const prevKey = prev?.[highlightIndex.value]?.key
    if (prevKey !== undefined) {
      const preservedIndex = enabledIndexByKey.value.get(prevKey)
      if (preservedIndex !== undefined) {
        highlightIndex.value = preservedIndex
        return
      }
    }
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

  return {
    hoveredKey,
    highlightKey,
    activeOptionId,
    isItemDisabled,
    handleItemHover,
    clearHover,
    handleListMouseOver,
    handleKeydown,
    reset,
  }
}
