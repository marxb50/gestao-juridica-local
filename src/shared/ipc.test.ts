import { describe, expect, it } from 'vitest'
import {
  exportFileInputSchema,
  resetConfirmationSchema,
  taskInputSchema
} from './ipc'

describe('local IPC input schemas', () => {
  it('rejects unsafe export filenames', () => {
    expect(exportFileInputSchema.parse({ suggestedName: 'contatos.csv', content: 'a;b' })).toEqual({
      suggestedName: 'contatos.csv',
      content: 'a;b'
    })
    expect(() => exportFileInputSchema.parse({ suggestedName: '..\\secrets.txt', content: 'x' })).toThrow()
  })

  it('validates a recurring legal task at the IPC boundary', () => {
    expect(taskInputSchema.parse({
      title: 'Revisar prazo do processo',
      matterId: 'matter-orbe',
      ownerId: 'usr-marina',
      dueDate: '2026-08-17',
      dueTime: '14:30',
      kind: 'Revisão',
      fatal: true,
      priority: 'urgent',
      recurrence: 'weekly'
    })).toEqual(expect.objectContaining({ recurrence: 'weekly' }))

    expect(() => taskInputSchema.parse({
      title: 'Prazo',
      matterId: '',
      ownerId: 'usr-marina',
      dueDate: '17/08/2026',
      dueTime: '',
      kind: 'Prazo',
      fatal: false,
      priority: 'normal',
      recurrence: 'weekly'
    })).toThrow()

    expect(() => taskInputSchema.parse({
      title: 'Prazo impossível',
      matterId: '',
      ownerId: 'usr-marina',
      dueDate: '2026-02-31',
      dueTime: '',
      kind: 'Prazo',
      fatal: false,
      priority: 'normal',
      recurrence: 'none'
    })).toThrow()
  })

  it('requires the exact destructive reset phrase', () => {
    expect(resetConfirmationSchema.parse('RESETAR')).toBe('RESETAR')
    expect(() => resetConfirmationSchema.parse('resetar')).toThrow()
  })
})
