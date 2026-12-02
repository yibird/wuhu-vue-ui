import { useIntervalFn } from '@wuhu-vue-ui/core'
import { computed, onMounted, onScopeDispose, watch, type ComputedRef, type Ref } from 'vue'
import type { GanttView } from '../types'
import {
  addDays,
  dayDiff,
  eachDay,
  endOfMonth,
  isSameDay,
  isWeekend,
  maxDate,
  minDate,
  parseDate,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type DateLike,
} from '../utils/date'
import { DEFAULT_DAY_WIDTH, type HeaderSegment } from '../utils/layout'
import type { TaskResolution } from '../utils/tasks'

export interface GanttFormatters {
  day: Intl.DateTimeFormat
  weekday: Intl.DateTimeFormat
  week: Intl.DateTimeFormat
  monthShort: Intl.DateTimeFormat
  monthPrimary: Intl.DateTimeFormat
  year: Intl.DateTimeFormat
  fullDate: Intl.DateTimeFormat
}

export interface UseGanttTimelineOptions {
  resolution: ComputedRef<TaskResolution>
  today: Ref<Date>
  view: () => GanttView
  dayWidth: () => number | undefined
  startDate: () => DateLike | undefined
  endDate: () => DateLike | undefined
  rangePadding: () => number
  maxRangeDays: () => number
  weekStartsOn: () => number
  locale: () => string
  showToday: () => boolean
}

export function useGanttTimeline(options: UseGanttTimelineOptions) {
  const weekStartsOn = computed(() => ((Math.trunc(options.weekStartsOn()) % 7) + 7) % 7)

  const dayWidth = computed(() => {
    const custom = options.dayWidth()
    return custom && custom > 0 ? custom : DEFAULT_DAY_WIDTH[options.view()]
  })

  const range = computed(() => {
    const tasks = options.resolution.value.all
    const view = options.view()
    const basePadding = options.rangePadding()
    const min = minDate(tasks.map((task) => task.start))
    const max = maxDate(tasks.map((task) => task.end))
    const padding =
      view === 'month'
        ? Math.max(basePadding, 20)
        : view === 'week'
          ? Math.max(basePadding, 7)
          : basePadding

    const explicitStart = options.startDate()
    const explicitEnd = options.endDate()

    let start =
      parseDate(explicitStart) ?? (min ? addDays(min, -padding) : addDays(options.today.value, -3))
    let end =
      parseDate(explicitEnd) ?? (max ? addDays(max, padding) : addDays(options.today.value, 27))

    if (explicitStart === undefined || explicitStart === null) {
      if (view === 'week') start = startOfWeek(start, weekStartsOn.value)
      else if (view === 'month') start = startOfMonth(start)
    }

    if (explicitEnd === undefined || explicitEnd === null) {
      if (view === 'week') end = addDays(startOfWeek(end, weekStartsOn.value), 6)
      else if (view === 'month') end = endOfMonth(end)
    }

    start = startOfDay(start)
    end = startOfDay(end)
    if (dayDiff(end, start) < 0) end = start

    const maxDays = options.maxRangeDays()
    const rangeDays = dayDiff(end, start) + 1
    if (maxDays > 0 && rangeDays > maxDays) {
      end = addDays(start, maxDays - 1)
    }

    return { start, end }
  })

  const totalDays = computed(() => Math.max(1, dayDiff(range.value.end, range.value.start) + 1))
  const days = computed(() => eachDay(range.value.start, range.value.end))
  const timelineWidth = computed(() => totalDays.value * dayWidth.value)

  const todayOffset = computed(() => dayDiff(options.today.value, range.value.start))
  const todayVisible = computed(
    () => options.showToday() && todayOffset.value >= 0 && todayOffset.value < totalDays.value,
  )
  const todayX = computed(() => todayOffset.value * dayWidth.value + dayWidth.value / 2)

  const formatters = computed<GanttFormatters>(() => {
    const locale = options.locale()
    const create = (fmtOptions: Intl.DateTimeFormatOptions) => {
      try {
        return new Intl.DateTimeFormat(locale, fmtOptions)
      } catch {
        return new Intl.DateTimeFormat(undefined, fmtOptions)
      }
    }

    return {
      day: create({ day: 'numeric' }),
      weekday: create({ weekday: 'narrow' }),
      week: create({ month: 'numeric', day: 'numeric' }),
      monthShort: create({ month: 'short' }),
      monthPrimary: create({ year: '2-digit', month: 'short' }),
      year: create({ year: 'numeric' }),
      fullDate: create({ year: 'numeric', month: 'short', day: 'numeric' }),
    }
  })

  const primarySegments = computed<HeaderSegment[]>(() => {
    const segments = new Map<string, HeaderSegment>()
    const formatter = formatters.value
    const isYear = options.view() === 'month'

    for (const [index, day] of days.value.entries()) {
      const key = isYear ? `y-${day.getFullYear()}` : `m-${day.getFullYear()}-${day.getMonth()}`
      let segment = segments.get(key)
      if (!segment) {
        segment = {
          key,
          label: isYear ? formatter.year.format(day) : formatter.monthPrimary.format(day),
          width: 0,
          count: 0,
          startIndex: index,
          startDate: day,
          weekend: false,
          current: false,
        }
        segments.set(key, segment)
      }

      segment.width += dayWidth.value
      segment.count += 1
    }

    return [...segments.values()]
  })

  const secondarySegments = computed<HeaderSegment[]>(() => {
    const formatter = formatters.value
    const view = options.view()

    if (view === 'day') {
      return days.value.map((day, index) => ({
        key: `d-${day.getTime()}`,
        label: formatter.day.format(day),
        sublabel: formatter.weekday.format(day),
        width: dayWidth.value,
        count: 1,
        startIndex: index,
        startDate: day,
        weekend: isWeekend(day),
        current: options.showToday() && isSameDay(day, options.today.value),
      }))
    }

    const segments = new Map<string, HeaderSegment>()

    for (const [index, day] of days.value.entries()) {
      const key =
        view === 'week'
          ? `w-${startOfWeek(day, weekStartsOn.value).getTime()}`
          : `m-${day.getFullYear()}-${day.getMonth()}`

      let segment = segments.get(key)
      if (!segment) {
        segment = {
          key,
          label: view === 'week' ? formatter.week.format(day) : formatter.monthShort.format(day),
          width: 0,
          count: 0,
          startIndex: index,
          startDate: day,
          weekend: false,
          current: false,
        }
        segments.set(key, segment)
      }

      segment.width += dayWidth.value
      segment.count += 1
      if (options.showToday() && isSameDay(day, options.today.value)) segment.current = true
    }

    return [...segments.values()]
  })

  function refreshToday() {
    const next = startOfDay(new Date())
    if (!isSameDay(next, options.today.value)) options.today.value = next
  }

  const todayInterval = useIntervalFn(refreshToday, 60_000)

  watch(options.showToday, (visible) => {
    if (visible) todayInterval.start()
    else todayInterval.stop()
  })

  onMounted(() => {
    if (options.showToday()) todayInterval.start()
  })

  onScopeDispose(() => {
    todayInterval.stop()
  })

  return {
    weekStartsOn,
    dayWidth,
    range,
    totalDays,
    days,
    timelineWidth,
    todayVisible,
    todayX,
    formatters,
    primarySegments,
    secondarySegments,
  }
}
