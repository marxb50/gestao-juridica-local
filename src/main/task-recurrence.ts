import type { TaskRecurrence } from '../shared/models'

interface CivilDateParts {
  year: number
  month: number
  day: number
}

function parseCivilDate(value: string): CivilDateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) throw new Error('Data civil inválida para recorrência.')

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error('Data civil inválida para recorrência.')
  }

  return { year, month, day }
}

function formatCivilDate(date: Date): string {
  return [
    date.getUTCFullYear().toString().padStart(4, '0'),
    (date.getUTCMonth() + 1).toString().padStart(2, '0'),
    date.getUTCDate().toString().padStart(2, '0')
  ].join('-')
}

export function addCivilDays(value: string, days: number): string {
  const { year, month, day } = parseCivilDate(value)
  return formatCivilDate(new Date(Date.UTC(year, month - 1, day + days)))
}

export function getNextTaskDueDate(
  dueDate: string,
  recurrence: TaskRecurrence,
  monthlyAnchorDay?: number
): string {
  const { year, month, day } = parseCivilDate(dueDate)
  if (recurrence === 'none') throw new Error('A tarefa não possui recorrência.')

  if (recurrence === 'monthly') {
    const anchorDay = monthlyAnchorDay ?? day
    if (!Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 31) {
      throw new Error('Dia-base inválido para recorrência mensal.')
    }
    const nextMonthStart = new Date(Date.UTC(year, month, 1))
    const lastDay = new Date(Date.UTC(
      nextMonthStart.getUTCFullYear(),
      nextMonthStart.getUTCMonth() + 1,
      0
    )).getUTCDate()
    return formatCivilDate(new Date(Date.UTC(
      nextMonthStart.getUTCFullYear(),
      nextMonthStart.getUTCMonth(),
      Math.min(anchorDay, lastDay)
    )))
  }

  return addCivilDays(dueDate, recurrence === 'daily' ? 1 : 7)
}
