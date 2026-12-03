import { useIntervalFn } from '@wuhu-vue-ui/core'
import { computed, onMounted, onScopeDispose, watch, type ComputedRef, type Ref } from 'vue'
import type { GanttView } from '../types'
import {
  addDays,
  dayDiff,
  daySerial,
  eachDay,
  endOfMonth,
  isSameDay,
  isWeekend,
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
  weekdayLabels: string[]
  dayLabels: string[]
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

    let min: Date | null = null
    let minSerial = Infinity
    let max: Date | null = null
    let maxSerial = -Infinity
    for (let index = 0; index < tasks.length; index += 1) {
      const task = tasks[index]!
      const sSerial = daySerial(task.start)
      if (sSerial < minSerial) {
        minSerial = sSerial
        min = task.start
      }
      const eSerial = daySerial(task.end)
      if (eSerial > maxSerial) {
        maxSerial = eSerial
        max = task.end
      }
    }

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

  const rangeStartSerial = computed(() => daySerial(range.value.start))
  const totalDays = computed(() => Math.max(1, dayDiff(range.value.end, range.value.start) + 1))
  const days = computed(() => eachDay(range.value.start, range.value.end))
  const timelineWidth = computed(() => totalDays.value * dayWidth.value)

  const todaySerial = computed(() => daySerial(options.today.value))
  const todayOffset = computed(() => todaySerial.value - rangeStartSerial.value)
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

    const day = create({ day: 'numeric' })
    const weekday = create({ weekday: 'narrow' })

    // Precompute the 7 weekday labels (2023-01-01 is a Sunday) and 31 day labels
    // once per locale instead of calling Intl.DateTimeFormat 1,460+ times.
    const weekdayLabels: string[] = []
    for (let dow = 0; dow < 7; dow += 1) {
      weekdayLabels.push(weekday.format(new Date(2023, 0, 1 + dow)))
    }
    const dayLabels: string[] = ['']
    for (let dom = 1; dom <= 31; dom += 1) {
      dayLabels.push(day.format(new Date(2023, 0, dom)))
    }

    return {
      day,
      weekday,
      week: create({ month: 'numeric', day: 'numeric' }),
      monthShort: create({ month: 'short' }),
      monthPrimary: create({ year: '2-digit', month: 'short' }),
      year: create({ year: 'numeric' }),
      fullDate: create({ year: 'numeric', month: 'short', day: 'numeric' }),
      weekdayLabels,
      dayLabels,
    }
  })

  const primarySegments = computed<HeaderSegment[]>(() => {
    const segments: HeaderSegment[] = []
    const formatter = formatters.value
    const isYear = options.view() === 'month'
    const allDays = days.value
    const width = dayWidth.value
    let currentSegment: HeaderSegment | null = null

    for (let index = 0; index < allDays.length; index += 1) {
      const day = allDays[index]!
      const key = isYear ? `y-${day.getFullYear()}` : `m-${day.getFullYear()}-${day.getMonth()}`
      if (!currentSegment || currentSegment.key !== key) {
        currentSegment = {
          key,
          label: isYear ? formatter.year.format(day) : formatter.monthPrimary.format(day),
          width: 0,
          count: 0,
          startIndex: index,
          startDate: day,
          weekend: false,
          current: false,
        }
        segments.push(currentSegment)
      }

      currentSegment.width += width
      currentSegment.count += 1
    }

    return segments
  })

  const secondarySegments = computed<HeaderSegment[]>(() => {
    const formatter = formatters.value
    const view = options.view()
    const allDays = days.value
    const width = dayWidth.value
    const showToday = options.showToday()
    const tOffset = todayOffset.value

    if (view === 'day') {
      const result: HeaderSegment[] = []
      const { dayLabels, weekdayLabels } = formatter
      for (let index = 0; index < allDays.length; index += 1) {
        const day = allDays[index]!
        result.push({
          key: `d-${day.getTime()}`,
          label: dayLabels[day.getDate()] ?? formatter.day.format(day),
          sublabel: weekdayLabels[day.getDay()] ?? formatter.weekday.format(day),
          width,
          count: 1,
          startIndex: index,
          startDate: day,
          weekend: isWeekend(day),
          current: showToday && index === tOffset,
        })
      }
      return result
    }

    const segments: HeaderSegment[] = []
    let currentSegment: HeaderSegment | null = null
    const weekStart = weekStartsOn.value

    for (let index = 0; index < allDays.length; index += 1) {
      const day = allDays[index]!
      const key =
        view === 'week'
          ? `w-${startOfWeek(day, weekStart).getTime()}`
          : `m-${day.getFullYear()}-${day.getMonth()}`

      if (!currentSegment || currentSegment.key !== key) {
        currentSegment = {
          key,
          label: view === 'week' ? formatter.week.format(day) : formatter.monthShort.format(day),
          width: 0,
          count: 0,
          startIndex: index,
          startDate: day,
          weekend: false,
          current: false,
        }
        segments.push(currentSegment)
      }

      currentSegment.width += width
      currentSegment.count += 1
      if (showToday && index === tOffset) currentSegment.current = true
    }

    return segments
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
    rangeStartSerial,
    totalDays,
    days,
    timelineWidth,
    todaySerial,
    todayVisible,
    todayX,
    formatters,
    primarySegments,
    secondarySegments,
  }
}
