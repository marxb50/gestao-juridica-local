import { describe, expect, it } from 'vitest'
import { formatCurrency, formatDate, getInitials, normalizeSearchText, taskTone } from './format'

describe('format helpers', () => {
  it('formats integer cents as Brazilian currency', () => {
    expect(formatCurrency(123456)).toBe('R$ 1.234,56')
  })

  it('formats civil dates without timezone drift', () => {
    expect(formatDate('2026-08-09')).toBe('09 ago. 2026')
  })

  it('creates short initials for avatars', () => {
    expect(getInitials('Marina Costa Albuquerque')).toBe('MC')
    expect(getInitials('Equipe Demo')).toBe('ED')
  })

  it('marks overdue and due-today tasks', () => {
    expect(taskTone('2026-08-08', 'pending', '2026-08-09')).toBe('danger')
    expect(taskTone('2026-08-09', 'pending', '2026-08-09')).toBe('warning')
    expect(taskTone('2026-08-10', 'pending', '2026-08-09')).toBe('neutral')
    expect(taskTone('2026-08-08', 'completed', '2026-08-09')).toBe('success')
  })

  it('normalizes case and diacritics for forgiving local search', () => {
    expect(normalizeSearchText('  Ação CÍVEL — João  ')).toBe('acao civel — joao')
  })
})
