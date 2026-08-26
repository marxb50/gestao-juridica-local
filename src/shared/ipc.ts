import { z } from 'zod'
export { ipcChannels } from './channels'

export const contactInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  kind: z.enum(['person', 'company']),
  email: z.email().or(z.literal('')),
  phone: z.string().trim().max(30),
  origin: z.string().trim().min(2).max(80),
  ownerId: z.string().trim().min(1),
  notes: z.string().trim().max(2_000)
})

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}, 'Data civil inválida.')

export const matterInputSchema = z.object({
  clientId: z.string().trim().max(100),
  title: z.string().trim().min(3).max(180),
  area: z.string().trim().min(2).max(80),
  phase: z.string().trim().min(2).max(80),
  ownerId: z.string().trim().min(1).max(100),
  cnj: z.string().trim().max(40),
  nextDeadline: isoDateSchema.or(z.literal(''))
})

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

export const calendarEventInputSchema = z.object({
  title: z.string().trim().min(3).max(180),
  date: isoDateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  type: z.enum(['commitment', 'deadline', 'task']),
  ownerId: z.string().trim().min(1).max(100),
  matterId: z.string().trim().max(100)
}).refine((value) => value.endTime > value.startTime, {
  message: 'O horário final deve ser posterior ao inicial.',
  path: ['endTime']
})

export const financialTransactionInputSchema = z.object({
  description: z.string().trim().min(3).max(180),
  type: z.enum(['income', 'expense']),
  amountCents: z.number().int().positive().max(1_000_000_000_00),
  date: isoDateSchema,
  status: z.enum(['planned', 'paid', 'overdue']),
  account: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(100),
  matterId: z.string().trim().max(100)
})

export const taskInputSchema = z.object({
  title: z.string().trim().min(3).max(180),
  matterId: z.string().trim().max(100),
  ownerId: z.string().trim().min(1).max(100),
  dueDate: isoDateSchema,
  dueTime: timeSchema.or(z.literal('')),
  kind: z.string().trim().min(2).max(80),
  fatal: z.boolean(),
  priority: z.enum(['normal', 'important', 'urgent']),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly'])
})

export const resetConfirmationSchema = z.literal('RESETAR')

export const exportFileInputSchema = z.object({
  suggestedName: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}\.csv$/),
  content: z.string().max(10_000_000)
})

export const entityIdSchema = z.string().trim().min(1).max(100)

export const moveOpportunitySchema = z.object({
  id: entityIdSchema,
  stage: z.enum(['inbox', 'diagnosis', 'proposal', 'closing'])
})

export const searchQuerySchema = z.string().trim().min(1).max(120)
