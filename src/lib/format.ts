import { DAYS, type OpeningHours } from './types'

export function formatDayHours(day: OpeningHours[keyof OpeningHours] | undefined): string {
  if (!day || day.closed) return 'Closed'
  return `${day.open} – ${day.close}`
}

export function formatOpeningHours(hours: OpeningHours | null | undefined): string {
  if (!hours) return ''
  return DAYS.map(({ key, label }) => `${label}: ${formatDayHours(hours[key])}`).join('\n')
}

export function todayKey(date = new Date()): keyof OpeningHours {
  const names: Array<keyof OpeningHours> = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  return names[date.getDay()]
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
