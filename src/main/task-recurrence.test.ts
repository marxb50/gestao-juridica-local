import { describe, expect, it } from 'vitest'
import { getNextTaskDueDate } from './task-recurrence'

describe('getNextTaskDueDate', () => {
  it('advances daily and weekly recurrences using civil dates', () => {
    expect(getNextTaskDueDate('2026-08-10', 'daily')).toBe('2026-08-11')
    expect(getNextTaskDueDate('2026-08-10', 'weekly')).toBe('2026-08-17')
  })

  it('clamps monthly recurrences to the last valid day', () => {
    expect(getNextTaskDueDate('2026-01-31', 'monthly')).toBe('2026-02-28')
    expect(getNextTaskDueDate('2028-01-31', 'monthly')).toBe('2028-02-29')
    expect(getNextTaskDueDate('2026-02-28', 'monthly', 31)).toBe('2026-03-31')
  })

  it('rejects a non-recurring task', () => {
    expect(() => getNextTaskDueDate('2026-08-10', 'none')).toThrow('não possui recorrência')
  })
})
