// Calendar days are local. A UTC conversion can shift midnight into yesterday.
export function day(offset = 0, from: string | Date = new Date()) {
  const date = typeof from === 'string' ? new Date(from + 'T12:00:00') : new Date(from)
  date.setDate(date.getDate() + offset)
  const two = (number: number) => String(number).padStart(2, '0')
  return [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-')
}

export function validDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && day(0, value) === value
}

export function displayDay(value: string) {
  if (!value) return '—'
  return new Date(value.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}
