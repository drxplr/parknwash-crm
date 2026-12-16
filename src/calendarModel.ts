import { addDays, dayLabel } from './model'
import type { Booking } from './model'
export const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
export type CalendarRange = 'Day' | 'Week' | 'Month' | 'Year'
export function bookingRange(date: string, range: CalendarRange) {
  if (range === 'Day') return { start: date, end: date }
  if (range === 'Year')
    return { start: date.slice(0, 4) + '-01-01', end: date.slice(0, 4) + '-12-31' }
  if (range === 'Week') {
    const start = startOfWeek(date)
    return { start, end: addDays(start, 6) }
  }
  const start = date.slice(0, 7) + '-01'
  const next = new Date(start + 'T12:00:00Z')
  next.setUTCMonth(next.getUTCMonth() + 1)
  return { start, end: addDays(next.toISOString().slice(0, 10), -1) }
}
export function shiftCalendarDate(date: string, range: CalendarRange, direction: -1 | 1) {
  if (range === 'Year') return String(Number(date.slice(0, 4)) + direction) + '-01-01'
  if (range !== 'Month') return addDays(date, direction * (range === 'Week' ? 7 : 1))
  const next = new Date(date.slice(0, 7) + '-01T12:00:00Z')
  next.setUTCMonth(next.getUTCMonth() + direction)
  return next.toISOString().slice(0, 10)
}
export function monthGridDays(date: string) {
  const bounds = bookingRange(date, 'Month')
  const start = startOfWeek(bounds.start)
  const end = addDays(startOfWeek(bounds.end), 6)
  const count = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
  return Array.from({ length: count }, (_, i) => addDays(start, i))
}
export function startOfWeek(date: string) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay()
  return addDays(date, -((weekday + 6) % 7))
}
export function calendarRangeLabel(start: string, end: string) {
  const label = (date: string, year: boolean) =>
    dayLabel(date, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) })
  if (start === end)
    return dayLabel(start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return `${label(start, start.slice(0, 4) !== end.slice(0, 4))} – ${label(end, true)}`
}
export function layoutBookings<T extends Pick<Booking, 'id' | 'time' | 'duration'>>(bookings: T[]) {
  const result: { booking: T; column: number; columns: number }[] = []
  let group: { booking: T; column: number; columns: number }[] = [],
    ends: number[] = [],
    groupEnd = -1
  const flush = () => {
    for (const item of group) result.push({ ...item, columns: ends.length })
    group = []
    ends = []
    groupEnd = -1
  }
  for (const booking of [...bookings].sort(
    (a, b) =>
      minutes(a.time) - minutes(b.time) || b.duration - a.duration || a.id.localeCompare(b.id),
  )) {
    const start = minutes(booking.time)
    if (start >= groupEnd) flush()
    let column = ends.findIndex((end) => end <= start)
    if (column < 0) column = ends.length
    ends[column] = start + booking.duration
    groupEnd = Math.max(groupEnd, start + booking.duration)
    group.push({ booking, column, columns: 0 })
  }
  flush()
  return result
}
