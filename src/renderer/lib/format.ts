import type { TaskStatus } from '../../shared/models'

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
})

const compactCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1
})

export function formatCurrency(valueCents: number): string {
  return currencyFormatter.format(valueCents / 100)
}

export function formatCompactCurrency(valueCents: number): string {
  return compactCurrencyFormatter.format(valueCents / 100)
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return '—'
  const date = new Date(year, month - 1, day)
  if (options) return new Intl.DateTimeFormat('pt-BR', options).format(date)

  const parts = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).formatToParts(date)
  const valueOf = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${valueOf('day')} ${valueOf('month')} ${valueOf('year')}`.trim()
}

export function formatRelativeDate(value: string, reference: string): string {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`)
  const today = new Date(`${reference.slice(0, 10)}T12:00:00`)
  const difference = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  if (difference === 0) return 'Hoje'
  if (difference === 1) return 'Amanhã'
  if (difference === -1) return 'Ontem'
  if (difference > 1 && difference <= 6) return `Em ${difference} dias`
  if (difference < -1 && difference >= -6) return `${Math.abs(difference)} dias atrás`
  return formatDate(value, { day: '2-digit', month: 'short' })
}

export function getInitials(name: string): string {
  const names = name.trim().split(/\s+/).filter(Boolean)
  const initials = names.length > 1 ? `${names[0][0]}${names[1][0]}` : names[0]?.slice(0, 2)
  return (initials ?? '?').toUpperCase()
}

export function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

export type Tone = 'neutral' | 'warning' | 'danger' | 'success'

export function taskTone(dueDate: string, status: TaskStatus, reference: string): Tone {
  if (status === 'completed') return 'success'
  if (dueDate < reference) return 'danger'
  if (dueDate === reference) return 'warning'
  return 'neutral'
}

export function percentage(value: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)))
}

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}
