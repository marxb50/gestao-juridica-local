import { randomUUID } from 'node:crypto'
import { copyFileSync, rmSync } from 'node:fs'
import { copyFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import Database from 'better-sqlite3'
import type {
  AppSnapshot,
  AuditEvent,
  CalendarEvent,
  CalendarEventInput,
  Contact,
  ContactInput,
  FinancialTransaction,
  FinancialTransactionInput,
  Matter,
  MatterInput,
  Opportunity,
  OpportunityStage,
  SearchResult,
  Task,
  TaskInput,
  User
} from '../shared/models'
import {
  demoCalendarEvents,
  demoContacts,
  demoDate,
  demoMatters,
  demoOpportunities,
  demoTasks,
  demoTransactions,
  demoUsers
} from './seed'
import { addCivilDays, getNextTaskDueDate } from './task-recurrence'

interface ContactRow extends Omit<Contact, 'tags'> {
  tags: string
}

interface TaskRow extends Omit<Task, 'fatal'> {
  fatal: number
}

interface AuditEventRow extends Omit<AuditEvent, 'payload'> {
  payload: string
}

const latestSchemaVersion = 5

export interface DatabaseOptions {
  referenceDate?: string
  initialData?: 'demo' | 'blank'
}

function localCivilDate(date = new Date()): string {
  return [
    date.getFullYear().toString().padStart(4, '0'),
    (date.getMonth() + 1).toString().padStart(2, '0'),
    date.getDate().toString().padStart(2, '0')
  ].join('-')
}

function civilDateOffset(from: string, to: string): number {
  const fromTime = Date.parse(`${addCivilDays(from, 0)}T00:00:00.000Z`)
  const toTime = Date.parse(`${addCivilDays(to, 0)}T00:00:00.000Z`)
  return Math.round((toTime - fromTime) / 86_400_000)
}

function shiftTimestamp(value: string, days: number): string {
  return `${addCivilDays(value.slice(0, 10), days)}${value.slice(10)}`
}

function parseStringArray(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) && parsed.every((item) => typeof item === 'string') ? parsed : []
  } catch {
    return []
  }
}

function parseAuditPayload(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value)
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {}
  } catch {
    return {}
  }
}

export interface LegalDatabase {
  readonly databasePath: string
  getSnapshot: () => AppSnapshot
  createContact: (input: ContactInput) => Contact
  updateContact: (id: string, input: ContactInput) => Contact
  deleteContact: (id: string) => void
  createMatter: (input: MatterInput) => Matter
  updateMatter: (id: string, input: MatterInput) => Matter
  deleteMatter: (id: string) => void
  createCalendarEvent: (input: CalendarEventInput) => CalendarEvent
  updateCalendarEvent: (id: string, input: CalendarEventInput) => CalendarEvent
  deleteCalendarEvent: (id: string) => void
  createFinancialTransaction: (input: FinancialTransactionInput) => FinancialTransaction
  updateFinancialTransaction: (id: string, input: FinancialTransactionInput) => FinancialTransaction
  deleteFinancialTransaction: (id: string) => void
  createTask: (input: TaskInput) => Task
  updateTask: (id: string, input: TaskInput) => Task
  deleteTask: (id: string) => void
  moveOpportunity: (id: string, stage: OpportunityStage) => Opportunity
  completeTask: (id: string) => Task
  search: (query: string) => SearchResult[]
  backupTo: (destinationPath: string) => Promise<void>
  restoreFrom: (sourcePath: string) => Promise<AppSnapshot>
  resetAllData: () => Promise<AppSnapshot>
  close: () => void
}

class SqliteLegalDatabase implements LegalDatabase {
  readonly databasePath: string
  private raw: Database.Database
  private readonly referenceDate: string

  constructor(path: string, options: DatabaseOptions = {}) {
    this.databasePath = path
    this.referenceDate = addCivilDays(options.referenceDate ?? localCivilDate(), 0)
    this.raw = new Database(path)
    this.initializeConnection(options.initialData ?? 'demo')
  }

  getSnapshot(): AppSnapshot {
    const users = this.raw.prepare([
      'SELECT id, name, initials, role, color',
      'FROM users ORDER BY sort_order'
    ].join(' ')).all() as User[]

    const contacts = (this.raw.prepare([
      'SELECT id, name, kind, email, phone, origin, owner_id AS ownerId, notes,',
      'tags_json AS tags, active_matters AS activeMatters,',
      'last_interaction AS lastInteraction, created_at AS createdAt',
      'FROM contacts WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE'
    ].join(' ')).all() as ContactRow[]).map((row) => ({
      ...row,
      tags: parseStringArray(row.tags)
    }))

    const matters = this.raw.prepare([
      'SELECT id, reference, cnj, client_id AS clientId, title, area, phase,',
      'owner_id AS ownerId, next_deadline AS nextDeadline, status, updated_at AS updatedAt',
      'FROM matters WHERE deleted_at IS NULL ORDER BY updated_at DESC'
    ].join(' ')).all() as Matter[]

    const tasks = (this.raw.prepare([
      'SELECT id, title, matter_id AS matterId, owner_id AS ownerId, due_date AS dueDate,',
      'due_time AS dueTime, kind, status, fatal, priority, recurrence, series_id AS seriesId,',
      'completed_at AS completedAt',
      'FROM tasks WHERE deleted_at IS NULL',
      'ORDER BY status ASC, due_date ASC, COALESCE(due_time, \'23:59\') ASC'
    ].join(' ')).all() as TaskRow[]).map((row) => ({ ...row, fatal: row.fatal === 1 }))

    const auditEvents = (this.raw.prepare([
      'SELECT id, entity_type AS entityType, entity_id AS entityId, action, actor_id AS actorId,',
      'payload_json AS payload, created_at AS createdAt',
      'FROM audit_events ORDER BY created_at DESC, rowid DESC'
    ].join(' ')).all() as AuditEventRow[]).map((row) => ({
      ...row,
      payload: parseAuditPayload(row.payload)
    }))

    const opportunities = this.raw.prepare([
      'SELECT id, client_name AS clientName, area, value_cents AS valueCents, stage,',
      'owner_id AS ownerId, last_interaction AS lastInteraction, stale_days AS staleDays',
      'FROM opportunities WHERE deleted_at IS NULL ORDER BY stage, stale_days DESC'
    ].join(' ')).all() as Opportunity[]

    const calendarEvents = this.raw.prepare([
      'SELECT id, title, date, start_time AS startTime, end_time AS endTime, type, status,',
      'owner_id AS ownerId, matter_id AS matterId',
      'FROM calendar_events WHERE deleted_at IS NULL ORDER BY date, start_time'
    ].join(' ')).all() as CalendarEvent[]

    const transactions = this.raw.prepare([
      'SELECT id, description, type, amount_cents AS amountCents, date, status, account,',
      'category, matter_id AS matterId',
      'FROM financial_transactions WHERE deleted_at IS NULL ORDER BY date DESC'
    ].join(' ')).all() as FinancialTransaction[]

    const pendingTasks = tasks.filter((task) => task.status === 'pending')
    const weekEnd = addCivilDays(this.referenceDate, 6)
    const monthPrefix = this.referenceDate.slice(0, 7)
    const paidThisMonth = transactions.filter(
      (transaction) => transaction.status === 'paid' && transaction.date.startsWith(monthPrefix)
    )
    const monthIncomeCents = paidThisMonth
      .filter((transaction) => transaction.type === 'income')
      .reduce((total, transaction) => total + transaction.amountCents, 0)
    const monthExpenseCents = paidThisMonth
      .filter((transaction) => transaction.type === 'expense')
      .reduce((total, transaction) => total + transaction.amountCents, 0)

    return {
      meta: {
        officeName: 'Aurora Legal — Demonstração',
        environment: 'demo',
        demoDate: this.referenceDate,
        appVersion: '0.4.0'
      },
      users,
      contacts,
      matters,
      tasks,
      auditEvents,
      opportunities,
      calendarEvents,
      transactions,
      metrics: {
        tasksToday: pendingTasks.filter((task) => task.dueDate === this.referenceDate).length,
        overdueTasks: pendingTasks.filter((task) => task.dueDate < this.referenceDate).length,
        weekCommitments: calendarEvents.filter(
          (event) => event.status === 'pending' && event.date >= this.referenceDate && event.date <= weekEnd
        ).length,
        receivableCents: transactions
          .filter((transaction) => transaction.type === 'income' && transaction.status === 'planned')
          .reduce((total, transaction) => total + transaction.amountCents, 0),
        opportunityValueCents: opportunities.reduce(
          (total, opportunity) => total + opportunity.valueCents,
          0
        ),
        monthIncomeCents,
        monthExpenseCents,
        monthResultCents: monthIncomeCents - monthExpenseCents,
        activeMatters: matters.filter((matter) => matter.status === 'active').length
      }
    }
  }

  createContact(input: ContactInput): Contact {
    const contact: Contact = {
      id: randomUUID(),
      ...input,
      tags: ['Lead'],
      activeMatters: 0,
      lastInteraction: this.referenceDate,
      createdAt: new Date().toISOString()
    }

    this.raw.transaction(() => {
      this.insertContact(contact)
      this.insertSearchEntry('contact', contact.id, contact.name, [contact.email, contact.origin].join(' '))
      this.audit('contact', contact.id, 'created', {
        name: contact.name,
        kind: contact.kind,
        origin: contact.origin,
        ownerId: contact.ownerId
      })
    })()

    return contact
  }

  updateContact(id: string, input: ContactInput): Contact {
    return this.raw.transaction(() => {
      const existing = this.findContact(id)
      const owner = this.raw.prepare('SELECT id FROM users WHERE id = ?').get(input.ownerId)
      if (!owner) throw new Error('Responsável não encontrado')

      const updatedAt = new Date().toISOString()
      const result = this.raw.prepare([
        'UPDATE contacts SET name = @name, kind = @kind, email = @email, phone = @phone,',
        'origin = @origin, owner_id = @ownerId, notes = @notes, updated_at = @updatedAt',
        'WHERE id = @id AND deleted_at IS NULL'
      ].join(' ')).run({ ...input, id, updatedAt })
      if (result.changes !== 1) throw new Error('Contato não encontrado')

      this.raw.prepare('DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?').run('contact', id)
      this.insertSearchEntry('contact', id, input.name, [input.email, input.origin].join(' '))
      this.audit('contact', id, 'updated', { name: input.name, ownerId: input.ownerId, kind: input.kind })
      return { ...existing, ...input }
    })()
  }

  deleteContact(id: string): void {
    this.raw.transaction(() => {
      const existing = this.findContact(id)
      if (existing.activeMatters > 0) {
        throw new Error('Não é possível excluir um contato com processos ativos.')
      }
      const deletedAt = new Date().toISOString()
      const result = this.raw.prepare(
        'UPDATE contacts SET deleted_at = @deletedAt, updated_at = @deletedAt WHERE id = @id AND deleted_at IS NULL'
      ).run({ id, deletedAt })
      if (result.changes !== 1) throw new Error('Contato não encontrado')
      this.raw.prepare('DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?').run('contact', id)
      this.audit('contact', id, 'deleted', { name: existing.name })
    })()
  }

  createMatter(input: MatterInput): Matter {
    return this.raw.transaction(() => {
      const client = input.clientId
        ? this.raw.prepare(
          'SELECT id FROM contacts WHERE id = ? AND deleted_at IS NULL'
        ).get(input.clientId)
        : true
      const owner = this.raw.prepare('SELECT id FROM users WHERE id = ?').get(input.ownerId)
      if (!client) throw new Error('Cliente não encontrado')
      if (!owner) throw new Error('Responsável não encontrado')

      const year = this.referenceDate.slice(0, 4)
      const references = this.raw.prepare(
        'SELECT reference FROM matters WHERE reference LIKE ? ORDER BY reference DESC'
      ).all(`${year}-%`) as Array<{ reference: string }>
      const lastSequence = references.reduce((maximum, row) => {
        const match = row.reference.match(/-(\d+)$/)
        return Math.max(maximum, match ? Number(match[1]) : 0)
      }, 0)
      const now = new Date().toISOString()
      const matter: Matter = {
        id: randomUUID(),
        reference: `${year}-${String(lastSequence + 1).padStart(3, '0')}`,
        cnj: input.cnj || null,
        clientId: input.clientId || null,
        title: input.title,
        area: input.area,
        phase: input.phase,
        ownerId: input.ownerId,
        nextDeadline: input.nextDeadline || null,
        status: 'active',
        updatedAt: now
      }

      this.raw.prepare([
        'INSERT INTO matters (id, reference, cnj, client_id, title, area, phase, owner_id, next_deadline, status, updated_at)',
        'VALUES (@id, @reference, @cnj, @clientId, @title, @area, @phase, @ownerId, @nextDeadline, @status, @updatedAt)'
      ].join(' ')).run(matter)
      if (input.clientId) {
        this.raw.prepare([
          'UPDATE contacts SET active_matters = active_matters + 1, updated_at = @updatedAt',
          'WHERE id = @clientId AND deleted_at IS NULL'
        ].join(' ')).run({ clientId: input.clientId, updatedAt: now })
      }
      this.insertSearchEntry('matter', matter.id, matter.title, [matter.reference, matter.cnj ?? 'Sem CNJ'].join(' '))
      this.audit('matter', matter.id, 'created', {
        title: matter.title,
        reference: matter.reference,
        clientId: matter.clientId,
        ownerId: matter.ownerId,
        area: matter.area
      })
      return matter
    })()
  }

  updateMatter(id: string, input: MatterInput): Matter {
    return this.raw.transaction(() => {
      const existing = this.findMatter(id)
      const client = input.clientId
        ? this.raw.prepare('SELECT id FROM contacts WHERE id = ? AND deleted_at IS NULL').get(input.clientId)
        : true
      const owner = this.raw.prepare('SELECT id FROM users WHERE id = ?').get(input.ownerId)
      if (!client) throw new Error('Cliente não encontrado')
      if (!owner) throw new Error('Responsável não encontrado')

      const updatedAt = new Date().toISOString()
      const updated: Matter = {
        ...existing,
        clientId: input.clientId || null,
        cnj: input.cnj || null,
        title: input.title,
        area: input.area,
        phase: input.phase,
        ownerId: input.ownerId,
        nextDeadline: input.nextDeadline || null,
        updatedAt
      }
      const result = this.raw.prepare([
        'UPDATE matters SET cnj = @cnj, client_id = @clientId, title = @title, area = @area,',
        'phase = @phase, owner_id = @ownerId, next_deadline = @nextDeadline, updated_at = @updatedAt',
        'WHERE id = @id AND deleted_at IS NULL'
      ].join(' ')).run({ ...updated, id })
      if (result.changes !== 1) throw new Error('Processo não encontrado')

      if (existing.status === 'active' && existing.clientId !== updated.clientId) {
        if (existing.clientId) this.adjustActiveMatters(existing.clientId, -1, updatedAt)
        if (updated.clientId) this.adjustActiveMatters(updated.clientId, 1, updatedAt)
      }
      this.raw.prepare('DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?').run('matter', id)
      this.insertSearchEntry('matter', id, updated.title, [updated.reference, updated.cnj ?? 'Sem CNJ'].join(' '))
      this.audit('matter', id, 'updated', {
        title: updated.title,
        reference: updated.reference,
        clientId: updated.clientId,
        ownerId: updated.ownerId,
        area: updated.area
      })
      return updated
    })()
  }

  deleteMatter(id: string): void {
    this.raw.transaction(() => {
      const existing = this.findMatter(id)
      const deletedAt = new Date().toISOString()
      const result = this.raw.prepare(
        'UPDATE matters SET deleted_at = @deletedAt, updated_at = @deletedAt WHERE id = @id AND deleted_at IS NULL'
      ).run({ id, deletedAt })
      if (result.changes !== 1) throw new Error('Processo não encontrado')
      if (existing.status === 'active' && existing.clientId) this.adjustActiveMatters(existing.clientId, -1, deletedAt)
      this.raw.prepare('DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?').run('matter', id)
      this.audit('matter', id, 'deleted', { title: existing.title, reference: existing.reference })
    })()
  }

  createCalendarEvent(input: CalendarEventInput): CalendarEvent {
    const event: CalendarEvent = {
      id: randomUUID(),
      title: input.title,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      type: input.type,
      status: 'pending',
      ownerId: input.ownerId,
      matterId: input.matterId || null
    }

    this.raw.transaction(() => {
      const owner = this.raw.prepare('SELECT id FROM users WHERE id = ?').get(event.ownerId)
      if (!owner) throw new Error('Responsável não encontrado')
      if (event.matterId) {
        const matter = this.raw.prepare(
          'SELECT id FROM matters WHERE id = ? AND deleted_at IS NULL'
        ).get(event.matterId)
        if (!matter) throw new Error('Processo não encontrado')
      }

      this.raw.prepare([
        'INSERT INTO calendar_events (id, title, date, start_time, end_time, type, status, owner_id, matter_id)',
        'VALUES (@id, @title, @date, @startTime, @endTime, @type, @status, @ownerId, @matterId)'
      ].join(' ')).run(event)
      this.audit('calendar_event', event.id, 'created', {
        title: event.title,
        date: event.date,
        ownerId: event.ownerId,
        matterId: event.matterId,
        type: event.type
      })
    })()

    return event
  }

  updateCalendarEvent(id: string, input: CalendarEventInput): CalendarEvent {
    return this.raw.transaction(() => {
      const existing = this.findCalendarEvent(id)
      const owner = this.raw.prepare('SELECT id FROM users WHERE id = ?').get(input.ownerId)
      if (!owner) throw new Error('Responsável não encontrado')
      if (input.matterId) {
        const matter = this.raw.prepare('SELECT id FROM matters WHERE id = ? AND deleted_at IS NULL').get(input.matterId)
        if (!matter) throw new Error('Processo não encontrado')
      }

      const updated: CalendarEvent = {
        ...existing,
        title: input.title,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        type: input.type,
        ownerId: input.ownerId,
        matterId: input.matterId || null
      }
      const result = this.raw.prepare([
        'UPDATE calendar_events SET title = @title, date = @date, start_time = @startTime,',
        'end_time = @endTime, type = @type, owner_id = @ownerId, matter_id = @matterId',
        'WHERE id = @id AND deleted_at IS NULL'
      ].join(' ')).run({ ...updated, id })
      if (result.changes !== 1) throw new Error('Compromisso não encontrado')
      this.audit('calendar_event', id, 'updated', {
        title: updated.title,
        date: updated.date,
        matterId: updated.matterId
      })
      return updated
    })()
  }

  deleteCalendarEvent(id: string): void {
    this.raw.transaction(() => {
      const existing = this.findCalendarEvent(id)
      const deletedAt = new Date().toISOString()
      const result = this.raw.prepare(
        'UPDATE calendar_events SET deleted_at = @deletedAt WHERE id = @id AND deleted_at IS NULL'
      ).run({ id, deletedAt })
      if (result.changes !== 1) throw new Error('Compromisso não encontrado')
      this.audit('calendar_event', id, 'deleted', { title: existing.title, date: existing.date })
    })()
  }

  createFinancialTransaction(input: FinancialTransactionInput): FinancialTransaction {
    const transaction: FinancialTransaction = {
      id: randomUUID(),
      description: input.description,
      type: input.type,
      amountCents: input.amountCents,
      date: input.date,
      status: input.status,
      account: input.account,
      category: input.category,
      matterId: input.matterId || null
    }

    this.raw.transaction(() => {
      if (transaction.matterId) {
        const matter = this.raw.prepare(
          'SELECT id FROM matters WHERE id = ? AND deleted_at IS NULL'
        ).get(transaction.matterId)
        if (!matter) throw new Error('Processo não encontrado')
      }

      this.raw.prepare([
        'INSERT INTO financial_transactions (id, description, type, amount_cents, date, status, account, category, matter_id)',
        'VALUES (@id, @description, @type, @amountCents, @date, @status, @account, @category, @matterId)'
      ].join(' ')).run(transaction)
      this.audit('financial_transaction', transaction.id, 'created', {
        description: transaction.description,
        type: transaction.type,
        amountCents: transaction.amountCents,
        status: transaction.status,
        matterId: transaction.matterId
      })
    })()

    return transaction
  }

  updateFinancialTransaction(id: string, input: FinancialTransactionInput): FinancialTransaction {
    return this.raw.transaction(() => {
      const existing = this.findFinancialTransaction(id)
      if (input.matterId) {
        const matter = this.raw.prepare('SELECT id FROM matters WHERE id = ? AND deleted_at IS NULL').get(input.matterId)
        if (!matter) throw new Error('Processo não encontrado')
      }

      const updated: FinancialTransaction = {
        ...existing,
        description: input.description,
        type: input.type,
        amountCents: input.amountCents,
        date: input.date,
        status: input.status,
        account: input.account,
        category: input.category,
        matterId: input.matterId || null
      }
      const result = this.raw.prepare([
        'UPDATE financial_transactions SET description = @description, type = @type, amount_cents = @amountCents,',
        'date = @date, status = @status, account = @account, category = @category, matter_id = @matterId',
        'WHERE id = @id AND deleted_at IS NULL'
      ].join(' ')).run({ ...updated, id })
      if (result.changes !== 1) throw new Error('Lançamento não encontrado')
      this.audit('financial_transaction', id, 'updated', {
        description: updated.description,
        type: updated.type,
        amountCents: updated.amountCents,
        status: updated.status,
        matterId: updated.matterId
      })
      return updated
    })()
  }

  deleteFinancialTransaction(id: string): void {
    this.raw.transaction(() => {
      const existing = this.findFinancialTransaction(id)
      const deletedAt = new Date().toISOString()
      const result = this.raw.prepare(
        'UPDATE financial_transactions SET deleted_at = @deletedAt WHERE id = @id AND deleted_at IS NULL'
      ).run({ id, deletedAt })
      if (result.changes !== 1) throw new Error('Lançamento não encontrado')
      this.audit('financial_transaction', id, 'deleted', { description: existing.description })
    })()
  }

  createTask(input: TaskInput): Task {
    return this.raw.transaction(() => {
      this.assertTaskRelations(input.ownerId, input.matterId)
      const id = randomUUID()
      const updatedAt = new Date().toISOString()
      const task: Task = {
        id,
        title: input.title,
        matterId: input.matterId || null,
        ownerId: input.ownerId,
        dueDate: input.dueDate,
        dueTime: input.dueTime || null,
        kind: input.kind,
        status: 'pending',
        fatal: input.fatal,
        priority: input.priority,
        recurrence: input.recurrence,
        seriesId: input.recurrence === 'none' ? null : id,
        completedAt: null
      }

      this.insertTask(task, updatedAt)
      this.insertSearchEntry('task', task.id, task.title, task.kind)
      this.audit('task', task.id, 'created', {
        title: task.title,
        dueDate: task.dueDate,
        recurrence: task.recurrence
      })
      return task
    })()
  }

  updateTask(id: string, input: TaskInput): Task {
    return this.raw.transaction(() => {
      const existing = this.findTask(id)
      if (existing.status === 'completed') {
        throw new Error('Uma tarefa concluída não pode ser editada.')
      }
      this.assertTaskRelations(input.ownerId, input.matterId)

      const updatedAt = new Date().toISOString()
      const seriesId = input.recurrence === 'none'
        ? null
        : input.recurrence !== existing.recurrence
          ? existing.id
          : existing.seriesId ?? existing.id
      const result = this.raw.prepare([
        'UPDATE tasks SET title = @title, matter_id = @matterId, owner_id = @ownerId,',
        'due_date = @dueDate, due_time = @dueTime, kind = @kind, fatal = @fatal,',
        'priority = @priority, recurrence = @recurrence, series_id = @seriesId,',
        'updated_at = @updatedAt WHERE id = @id AND status = \'pending\' AND deleted_at IS NULL'
      ].join(' ')).run({
        ...input,
        id,
        matterId: input.matterId || null,
        dueTime: input.dueTime || null,
        fatal: input.fatal ? 1 : 0,
        seriesId,
        updatedAt
      })
      if (result.changes !== 1) throw new Error('Tarefa não encontrada')

      this.raw.prepare('DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?').run('task', id)
      this.insertSearchEntry('task', id, input.title, input.kind)
      this.audit('task', id, 'updated', {
        title: input.title,
        dueDate: input.dueDate,
        recurrence: input.recurrence,
        previousRecurrence: existing.recurrence
      })
      return this.findTask(id)
    })()
  }

  deleteTask(id: string): void {
    this.raw.transaction(() => {
      const existing = this.findTask(id)
      if (existing.status === 'completed') {
        throw new Error('Uma tarefa concluída faz parte do histórico e não pode ser excluída.')
      }
      const deletedAt = new Date().toISOString()
      const result = this.raw.prepare([
        'UPDATE tasks SET deleted_at = @deletedAt, updated_at = @deletedAt',
        'WHERE id = @id AND status = \'pending\' AND deleted_at IS NULL'
      ].join(' ')).run({ id, deletedAt })
      if (result.changes !== 1) throw new Error('Tarefa não encontrada')

      this.raw.prepare('DELETE FROM search_index WHERE entity_type = ? AND entity_id = ?').run('task', id)
      this.audit('task', id, 'deleted', { title: existing.title })
    })()
  }

  moveOpportunity(id: string, stage: OpportunityStage): Opportunity {
    return this.raw.transaction(() => {
      const result = this.raw.prepare([
        'UPDATE opportunities SET stage = @stage, stale_days = 0, updated_at = @updatedAt',
        'WHERE id = @id AND deleted_at IS NULL'
      ].join(' ')).run({ id, stage, updatedAt: new Date().toISOString() })

      if (result.changes !== 1) {
        throw new Error('Oportunidade não encontrada')
      }

      const opportunity = this.findOpportunity(id)
      this.audit('opportunity', id, 'stage_changed', { name: opportunity.clientName, stage })
      return opportunity
    })()
  }

  completeTask(id: string): Task {
    return this.raw.transaction(() => {
      const existing = this.findTask(id)
      if (existing.status === 'completed') return existing
      const completedAt = new Date().toISOString()
      const result = this.raw.prepare([
        'UPDATE tasks SET status = \'completed\', completed_at = @completedAt, updated_at = @completedAt',
        'WHERE id = @id AND status = \'pending\' AND deleted_at IS NULL'
      ].join(' ')).run({ id, completedAt })

      if (result.changes !== 1) {
        throw new Error('A tarefa não pôde ser concluída')
      }

      let nextTaskId: string | null = null
      if (existing.recurrence !== 'none') {
        const rootDueDate = existing.seriesId
          ? (this.raw.prepare('SELECT due_date AS dueDate FROM tasks WHERE id = ?')
            .get(existing.seriesId) as { dueDate: string } | undefined)?.dueDate
          : undefined
        const monthlyAnchorDay = rootDueDate ? Number(rootDueDate.slice(8, 10)) : undefined
        const nextTask: Task = {
          ...existing,
          id: randomUUID(),
          dueDate: getNextTaskDueDate(existing.dueDate, existing.recurrence, monthlyAnchorDay),
          status: 'pending',
          seriesId: existing.seriesId ?? existing.id,
          completedAt: null
        }
        this.insertTask(nextTask, completedAt)
        this.insertSearchEntry('task', nextTask.id, nextTask.title, nextTask.kind)
        this.audit('task', nextTask.id, 'created', {
          title: nextTask.title,
          dueDate: nextTask.dueDate,
          recurrence: nextTask.recurrence,
          sourceTaskId: existing.id
        })
        nextTaskId = nextTask.id
      }

      this.audit('task', id, 'completed', {
        title: existing.title,
        nextTaskId
      })
      return this.findTask(id)
    })()
  }

  search(query: string): SearchResult[] {
    const terms = query
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)

    if (terms.length === 0) return []

    const match = terms.map((term) => '"' + term.replace(/"/g, '') + '"*').join(' AND ')
    return this.raw.prepare([
      'SELECT entity_id AS id, entity_type AS type, title, subtitle',
      'FROM search_index WHERE search_index MATCH ?',
      'ORDER BY rank LIMIT 12'
    ].join(' ')).all(match) as SearchResult[]
  }

  async backupTo(destinationPath: string): Promise<void> {
    if (this.databasePath !== ':memory:' && this.pathsMatch(destinationPath, this.databasePath)) {
      throw new Error('Escolha outro local para salvar a cópia dos dados.')
    }

    await rm(destinationPath, { force: true })
    await this.raw.backup(destinationPath)
    this.verifyDatabaseFile(destinationPath)
  }

  async restoreFrom(sourcePath: string): Promise<AppSnapshot> {
    if (this.databasePath === ':memory:') {
      throw new Error('A restauração exige um banco persistente.')
    }
    if (this.pathsMatch(sourcePath, this.databasePath)) {
      throw new Error('O arquivo escolhido já é o banco em uso.')
    }

    const operationId = randomUUID()
    const stagingPath = `${this.databasePath}.restore-${operationId}.tmp`
    const rollbackPath = `${this.databasePath}.rollback-${operationId}.tmp`
    let currentConnectionClosed = false

    try {
      await copyFile(sourcePath, stagingPath)
      this.assertLegalDatabaseFile(stagingPath)
      const candidate = new SqliteLegalDatabase(stagingPath, {
        referenceDate: this.referenceDate,
        initialData: 'blank'
      })
      candidate.close()
      this.verifyDatabaseFile(stagingPath)

      await this.raw.backup(rollbackPath)
      this.raw.close()
      currentConnectionClosed = true
      this.removeDatabaseSidecars()
      copyFileSync(stagingPath, this.databasePath)
      this.raw = new Database(this.databasePath)
      this.initializeConnection('blank')
      currentConnectionClosed = false
      return this.getSnapshot()
    } catch (error) {
      if (currentConnectionClosed) {
        try {
          this.removeDatabaseSidecars()
          copyFileSync(rollbackPath, this.databasePath)
          this.raw = new Database(this.databasePath)
          this.initializeConnection('blank')
          currentConnectionClosed = false
        } catch (rollbackError) {
          throw new Error('A restauração falhou e o banco local não pôde ser reaberto.', {
            cause: rollbackError
          })
        }
      }
      throw error
    } finally {
      await rm(stagingPath, { force: true })
      await rm(rollbackPath, { force: true })
    }
  }

  async resetAllData(): Promise<AppSnapshot> {
    if (this.databasePath === ':memory:') {
      this.raw.close()
      this.raw = new Database(':memory:')
      this.initializeConnection('blank')
      return this.getSnapshot()
    }

    const operationId = randomUUID()
    const stagingPath = `${this.databasePath}.reset-${operationId}.tmp`
    const rollbackPath = `${this.databasePath}.rollback-${operationId}.tmp`
    let currentConnectionClosed = false

    try {
      const emptyDatabase = new SqliteLegalDatabase(stagingPath, {
        referenceDate: this.referenceDate,
        initialData: 'blank'
      })
      emptyDatabase.close()
      await this.raw.backup(rollbackPath)
      this.raw.close()
      currentConnectionClosed = true
      this.removeDatabaseSidecars()
      copyFileSync(stagingPath, this.databasePath)
      this.raw = new Database(this.databasePath)
      this.initializeConnection('blank')
      currentConnectionClosed = false
      return this.getSnapshot()
    } catch (error) {
      if (currentConnectionClosed) {
        try {
          this.removeDatabaseSidecars()
          copyFileSync(rollbackPath, this.databasePath)
          this.raw = new Database(this.databasePath)
          this.initializeConnection('blank')
          currentConnectionClosed = false
        } catch (rollbackError) {
          throw new Error('A limpeza falhou e o banco local não pôde ser reaberto.', {
            cause: rollbackError
          })
        }
      }
      throw error
    } finally {
      await rm(stagingPath, { force: true })
      await rm(rollbackPath, { force: true })
    }
  }

  close(): void {
    this.raw.close()
  }

  private initializeConnection(initialData: 'demo' | 'blank'): void {
    this.configure()
    this.migrate()
    this.enforceAuditAppendOnly()
    if (initialData === 'demo') this.seedIfEmpty()
    else this.initializeBlankIfEmpty()
    this.verifyIntegrity()
  }

  private initializeBlankIfEmpty(): void {
    const initialized = this.raw.prepare('SELECT value FROM app_meta WHERE key = ?').get('seed_version')
    if (initialized) return

    this.raw.transaction(() => {
      this.raw.prepare([
        'INSERT OR IGNORE INTO users (id, name, initials, role, color, sort_order)',
        "VALUES ('usr-marina', 'Equipe Demo', 'ED', 'manager', '#126b5f', 0)"
      ].join(' ')).run()
      this.raw.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('seed_version', 'blank')
      this.raw.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)')
        .run('seed_reference_date', this.referenceDate)
    })()
  }

  private pathsMatch(first: string, second: string): boolean {
    return resolve(first).toLocaleLowerCase('en-US') === resolve(second).toLocaleLowerCase('en-US')
  }

  private removeDatabaseSidecars(): void {
    rmSync(`${this.databasePath}-wal`, { force: true })
    rmSync(`${this.databasePath}-shm`, { force: true })
  }

  private assertLegalDatabaseFile(databasePath: string): void {
    const inspection = new Database(databasePath, { readonly: true })
    try {
      const tables = new Set((inspection.prepare([
        "SELECT name FROM sqlite_master WHERE type = 'table'"
      ].join(' ')).all() as Array<{ name: string }>).map((entry) => entry.name))
      const requiredTables = ['app_meta', 'users', 'contacts', 'matters']
      if (!requiredTables.every((table) => tables.has(table))) {
        throw new Error('O arquivo escolhido não pertence a esta aplicação.')
      }
    } finally {
      inspection.close()
    }
  }

  private verifyDatabaseFile(databasePath: string): void {
    const inspection = new Database(databasePath, { readonly: true })
    try {
      if (inspection.pragma('quick_check', { simple: true }) !== 'ok') {
        throw new Error('O arquivo de dados não passou na verificação de integridade.')
      }
      if ((inspection.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('O arquivo de dados possui vínculos inválidos.')
      }
    } finally {
      inspection.close()
    }
  }

  private configure(): void {
    this.raw.pragma('foreign_keys = ON')
    this.raw.pragma('busy_timeout = 5000')
    if (this.databasePath !== ':memory:') this.raw.pragma('journal_mode = WAL')
  }

  private verifyIntegrity(): void {
    const result = this.raw.pragma('quick_check', { simple: true })
    if (result !== 'ok') {
      throw new Error('A verificação de integridade do banco local falhou.')
    }
    const foreignKeyViolations = this.raw.pragma('foreign_key_check') as unknown[]
    if (foreignKeyViolations.length > 0) {
      throw new Error('A verificação de vínculos do banco local falhou.')
    }
  }

  private migrate(): void {
    const currentVersion = this.raw.pragma('user_version', { simple: true }) as number
    if (currentVersion > latestSchemaVersion) {
      throw new Error('O banco foi criado por uma versão mais recente da aplicação.')
    }

    const rebuildMatters = currentVersion === 1
    const collapseTeam = currentVersion > 0 && currentVersion < 3
    const taskColumns = currentVersion > 0
      ? this.raw.pragma('table_info(tasks)') as Array<{ name: string }>
      : []
    const addTaskRecurrence = currentVersion > 0 && !taskColumns.some((column) => column.name === 'recurrence')
    const addTaskSeries = currentVersion > 0 && !taskColumns.some((column) => column.name === 'series_id')
    const auditColumns = currentVersion > 0
      ? this.raw.pragma('table_info(audit_events)') as Array<{ name: string }>
      : []
    const addAuditActor = currentVersion > 0 && !auditColumns.some((column) => column.name === 'actor_id')
    const tablesWithMatterReference = ['tasks', 'calendar_events', 'financial_transactions']
    const hasLegacyMatterReference = currentVersion > 0 && tablesWithMatterReference.some((table) =>
      (this.raw.pragma(`foreign_key_list(${table})`) as Array<{ table: string }>)
        .some((foreignKey) => foreignKey.table === 'matters_v1')
    )
    if (currentVersion === latestSchemaVersion && !hasLegacyMatterReference) return
    const repairMatterReferences = rebuildMatters || hasLegacyMatterReference
    if (repairMatterReferences) this.raw.pragma('foreign_keys = OFF')
    try {
      this.raw.transaction(() => {
        if (rebuildMatters) {
          this.raw.exec([
            'DROP INDEX IF EXISTS idx_matters_client;',
            'ALTER TABLE matters RENAME TO matters_v1;',
            'CREATE TABLE matters (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', reference TEXT NOT NULL UNIQUE, cnj TEXT, client_id TEXT REFERENCES contacts(id), title TEXT NOT NULL, area TEXT NOT NULL, phase TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), next_deadline TEXT, status TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);',
            'INSERT INTO matters (id, office_id, reference, cnj, client_id, title, area, phase, owner_id, next_deadline, status, updated_at, deleted_at) SELECT id, office_id, reference, cnj, client_id, title, area, phase, owner_id, next_deadline, status, updated_at, deleted_at FROM matters_v1;',
            'DROP TABLE matters_v1;'
          ].join('\n'))
        }
        if (repairMatterReferences) {
          const recurrenceValue = taskColumns.some((column) => column.name === 'recurrence')
            ? 'recurrence'
            : "'none'"
          const seriesValue = taskColumns.some((column) => column.name === 'series_id')
            ? 'series_id'
            : 'NULL'
          this.raw.exec([
            'DROP INDEX IF EXISTS idx_tasks_due_date;',
            'DROP INDEX IF EXISTS idx_tasks_series_due;',
            'ALTER TABLE tasks RENAME TO tasks_legacy_matter_fk;',
            'CREATE TABLE tasks (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', title TEXT NOT NULL, matter_id TEXT REFERENCES matters(id), owner_id TEXT NOT NULL REFERENCES users(id), due_date TEXT NOT NULL, due_time TEXT, kind TEXT NOT NULL, status TEXT NOT NULL, fatal INTEGER NOT NULL DEFAULT 0, priority TEXT NOT NULL, recurrence TEXT NOT NULL DEFAULT \'none\', series_id TEXT, completed_at TEXT, updated_at TEXT NOT NULL, deleted_at TEXT);',
            `INSERT INTO tasks (id, office_id, title, matter_id, owner_id, due_date, due_time, kind, status, fatal, priority, recurrence, series_id, completed_at, updated_at, deleted_at) SELECT id, office_id, title, matter_id, owner_id, due_date, due_time, kind, status, fatal, priority, ${recurrenceValue}, ${seriesValue}, completed_at, updated_at, deleted_at FROM tasks_legacy_matter_fk;`,
            'DROP TABLE tasks_legacy_matter_fk;',
            'ALTER TABLE calendar_events RENAME TO calendar_events_legacy_matter_fk;',
            'CREATE TABLE calendar_events (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', title TEXT NOT NULL, date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL, type TEXT NOT NULL, status TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), matter_id TEXT REFERENCES matters(id), deleted_at TEXT);',
            'INSERT INTO calendar_events (id, office_id, title, date, start_time, end_time, type, status, owner_id, matter_id, deleted_at) SELECT id, office_id, title, date, start_time, end_time, type, status, owner_id, matter_id, deleted_at FROM calendar_events_legacy_matter_fk;',
            'DROP TABLE calendar_events_legacy_matter_fk;',
            'DROP INDEX IF EXISTS idx_transactions_date;',
            'ALTER TABLE financial_transactions RENAME TO financial_transactions_legacy_matter_fk;',
            'CREATE TABLE financial_transactions (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', description TEXT NOT NULL, type TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0), date TEXT NOT NULL, status TEXT NOT NULL, account TEXT NOT NULL, category TEXT NOT NULL, matter_id TEXT REFERENCES matters(id), deleted_at TEXT);',
            'INSERT INTO financial_transactions (id, office_id, description, type, amount_cents, date, status, account, category, matter_id, deleted_at) SELECT id, office_id, description, type, amount_cents, date, status, account, category, matter_id, deleted_at FROM financial_transactions_legacy_matter_fk;',
            'DROP TABLE financial_transactions_legacy_matter_fk;'
          ].join('\n'))
        }
        this.raw.exec([
          'CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
          'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, initials TEXT NOT NULL, role TEXT NOT NULL, color TEXT NOT NULL, sort_order INTEGER NOT NULL);',
          'CREATE TABLE IF NOT EXISTS contacts (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', name TEXT NOT NULL, kind TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, origin TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), notes TEXT NOT NULL, tags_json TEXT NOT NULL, active_matters INTEGER NOT NULL DEFAULT 0, last_interaction TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);',
          'CREATE TABLE IF NOT EXISTS matters (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', reference TEXT NOT NULL UNIQUE, cnj TEXT, client_id TEXT REFERENCES contacts(id), title TEXT NOT NULL, area TEXT NOT NULL, phase TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), next_deadline TEXT, status TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);',
          'CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', title TEXT NOT NULL, matter_id TEXT REFERENCES matters(id), owner_id TEXT NOT NULL REFERENCES users(id), due_date TEXT NOT NULL, due_time TEXT, kind TEXT NOT NULL, status TEXT NOT NULL, fatal INTEGER NOT NULL DEFAULT 0, priority TEXT NOT NULL, recurrence TEXT NOT NULL DEFAULT \'none\', series_id TEXT, completed_at TEXT, updated_at TEXT NOT NULL, deleted_at TEXT);',
          'CREATE TABLE IF NOT EXISTS opportunities (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', client_name TEXT NOT NULL, area TEXT NOT NULL, value_cents INTEGER NOT NULL, stage TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), last_interaction TEXT NOT NULL, stale_days INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, deleted_at TEXT);',
          'CREATE TABLE IF NOT EXISTS calendar_events (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', title TEXT NOT NULL, date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL, type TEXT NOT NULL, status TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), matter_id TEXT REFERENCES matters(id), deleted_at TEXT);',
          'CREATE TABLE IF NOT EXISTS financial_transactions (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', description TEXT NOT NULL, type TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0), date TEXT NOT NULL, status TEXT NOT NULL, account TEXT NOT NULL, category TEXT NOT NULL, matter_id TEXT REFERENCES matters(id), deleted_at TEXT);',
          'CREATE TABLE IF NOT EXISTS audit_events (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT \'office-demo\', entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, action TEXT NOT NULL, actor_id TEXT NOT NULL DEFAULT \'usr-marina\', payload_json TEXT NOT NULL, created_at TEXT NOT NULL);',
          'CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(entity_type, entity_id UNINDEXED, title, subtitle, tokenize=\'unicode61 remove_diacritics 2\');',
          'CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date, status);',
          'CREATE INDEX IF NOT EXISTS idx_matters_client ON matters(client_id);',
          'CREATE INDEX IF NOT EXISTS idx_transactions_date ON financial_transactions(date, status);'
        ].join('\n'))
        if (addTaskRecurrence && !repairMatterReferences) {
          this.raw.exec("ALTER TABLE tasks ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'none';")
        }
        if (addTaskSeries && !repairMatterReferences) this.raw.exec('ALTER TABLE tasks ADD COLUMN series_id TEXT;')
        if (addAuditActor) this.raw.exec("ALTER TABLE audit_events ADD COLUMN actor_id TEXT NOT NULL DEFAULT 'usr-marina';")
        this.raw.exec([
          'CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_series_due ON tasks(series_id, due_date) WHERE series_id IS NOT NULL AND deleted_at IS NULL;',
          'CREATE INDEX IF NOT EXISTS idx_audit_entity_created ON audit_events(entity_type, entity_id, created_at DESC);'
        ].join('\n'))
        if (collapseTeam) {
          this.raw.exec([
            "INSERT OR IGNORE INTO users (id, name, initials, role, color, sort_order) VALUES ('usr-marina', 'Equipe Demo', 'ED', 'manager', '#126b5f', 0);",
            "UPDATE contacts SET owner_id = 'usr-marina' WHERE owner_id <> 'usr-marina';",
            "UPDATE matters SET owner_id = 'usr-marina' WHERE owner_id <> 'usr-marina';",
            "UPDATE tasks SET owner_id = 'usr-marina' WHERE owner_id <> 'usr-marina';",
            "UPDATE opportunities SET owner_id = 'usr-marina' WHERE owner_id <> 'usr-marina';",
            "UPDATE calendar_events SET owner_id = 'usr-marina' WHERE owner_id <> 'usr-marina';",
            "UPDATE users SET name = 'Equipe Demo', initials = 'ED', role = 'manager', color = '#126b5f', sort_order = 0 WHERE id = 'usr-marina';",
            "DELETE FROM users WHERE id <> 'usr-marina';"
          ].join('\n'))
        }
        this.raw.pragma(`user_version = ${latestSchemaVersion}`)
      })()
    } finally {
      if (repairMatterReferences) this.raw.pragma('foreign_keys = ON')
    }
  }

  private seedIfEmpty(): void {
    const seeded = this.raw.prepare('SELECT value FROM app_meta WHERE key = ?').get('seed_version') as
      | { value: string }
      | undefined
    if (seeded) return

    const dayShift = civilDateOffset(demoDate, this.referenceDate)
    const referenceYear = this.referenceDate.slice(0, 4)
    const shiftedContacts = demoContacts.map((contact) => ({
      ...contact,
      lastInteraction: addCivilDays(contact.lastInteraction, dayShift),
      createdAt: shiftTimestamp(contact.createdAt, dayShift)
    }))
    const shiftedMatters = demoMatters.map((matter) => ({
      ...matter,
      reference: matter.reference.replace(/^MJ-\d{4}-/, `MJ-${referenceYear}-`),
      nextDeadline: matter.nextDeadline ? addCivilDays(matter.nextDeadline, dayShift) : null,
      updatedAt: shiftTimestamp(matter.updatedAt, dayShift)
    }))
    const shiftedTasks = demoTasks.map((task) => ({
      ...task,
      dueDate: addCivilDays(task.dueDate, dayShift),
      completedAt: task.completedAt ? shiftTimestamp(task.completedAt, dayShift) : null
    }))
    const shiftedOpportunities = demoOpportunities.map((opportunity) => ({
      ...opportunity,
      lastInteraction: addCivilDays(opportunity.lastInteraction, dayShift)
    }))
    const shiftedEvents = demoCalendarEvents.map((event) => ({
      ...event,
      date: addCivilDays(event.date, dayShift)
    }))
    const shiftedTransactions = demoTransactions.map((transaction) => ({
      ...transaction,
      date: addCivilDays(transaction.date, dayShift)
    }))

    this.raw.transaction(() => {
      const insertUser = this.raw.prepare([
        'INSERT INTO users (id, name, initials, role, color, sort_order)',
        'VALUES (@id, @name, @initials, @role, @color, @sortOrder)'
      ].join(' '))
      demoUsers.forEach((user, index) => insertUser.run({ ...user, sortOrder: index }))

      shiftedContacts.forEach((contact) => this.insertContact(contact))

      const insertMatter = this.raw.prepare([
        'INSERT INTO matters (id, reference, cnj, client_id, title, area, phase, owner_id, next_deadline, status, updated_at)',
        'VALUES (@id, @reference, @cnj, @clientId, @title, @area, @phase, @ownerId, @nextDeadline, @status, @updatedAt)'
      ].join(' '))
      shiftedMatters.forEach((matter) => insertMatter.run(matter))

      const insertTask = this.raw.prepare([
        'INSERT INTO tasks (id, title, matter_id, owner_id, due_date, due_time, kind, status, fatal, priority, recurrence, series_id, completed_at, updated_at)',
        'VALUES (@id, @title, @matterId, @ownerId, @dueDate, @dueTime, @kind, @status, @fatal, @priority, @recurrence, @seriesId, @completedAt, @updatedAt)'
      ].join(' '))
      shiftedTasks.forEach((task) => insertTask.run({
        ...task,
        fatal: task.fatal ? 1 : 0,
        updatedAt: this.referenceDate
      }))

      const insertOpportunity = this.raw.prepare([
        'INSERT INTO opportunities (id, client_name, area, value_cents, stage, owner_id, last_interaction, stale_days, updated_at)',
        'VALUES (@id, @clientName, @area, @valueCents, @stage, @ownerId, @lastInteraction, @staleDays, @updatedAt)'
      ].join(' '))
      shiftedOpportunities.forEach((opportunity) => insertOpportunity.run({
        ...opportunity,
        updatedAt: this.referenceDate
      }))

      const insertEvent = this.raw.prepare([
        'INSERT INTO calendar_events (id, title, date, start_time, end_time, type, status, owner_id, matter_id)',
        'VALUES (@id, @title, @date, @startTime, @endTime, @type, @status, @ownerId, @matterId)'
      ].join(' '))
      shiftedEvents.forEach((event) => insertEvent.run(event))

      const insertTransaction = this.raw.prepare([
        'INSERT INTO financial_transactions (id, description, type, amount_cents, date, status, account, category, matter_id)',
        'VALUES (@id, @description, @type, @amountCents, @date, @status, @account, @category, @matterId)'
      ].join(' '))
      shiftedTransactions.forEach((transaction) => insertTransaction.run(transaction))

      shiftedContacts.forEach((contact) =>
        this.insertSearchEntry('contact', contact.id, contact.name, [contact.email, contact.origin].join(' '))
      )
      shiftedMatters.forEach((matter) =>
        this.insertSearchEntry('matter', matter.id, matter.title, [matter.reference, matter.cnj ?? 'Sem CNJ'].join(' '))
      )
      shiftedTasks.forEach((task) => this.insertSearchEntry('task', task.id, task.title, task.kind))

      this.raw.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('seed_version', '1')
      this.raw.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)')
        .run('seed_reference_date', this.referenceDate)
    })()
  }

  private enforceAuditAppendOnly(): void {
    this.raw.exec([
      'CREATE TRIGGER IF NOT EXISTS audit_events_prevent_update',
      'BEFORE UPDATE ON audit_events BEGIN',
      "SELECT RAISE(ABORT, 'audit_events is append-only');",
      'END;',
      'CREATE TRIGGER IF NOT EXISTS audit_events_prevent_delete',
      'BEFORE DELETE ON audit_events BEGIN',
      "SELECT RAISE(ABORT, 'audit_events is append-only');",
      'END;'
    ].join('\n'))
  }

  private insertContact(contact: Contact): void {
    this.raw.prepare([
      'INSERT INTO contacts (id, name, kind, email, phone, origin, owner_id, notes, tags_json, active_matters, last_interaction, created_at, updated_at)',
      'VALUES (@id, @name, @kind, @email, @phone, @origin, @ownerId, @notes, @tags, @activeMatters, @lastInteraction, @createdAt, @updatedAt)'
    ].join(' ')).run({ ...contact, tags: JSON.stringify(contact.tags), updatedAt: contact.createdAt })
  }

  private insertTask(task: Task, updatedAt: string): void {
    this.raw.prepare([
      'INSERT INTO tasks (id, title, matter_id, owner_id, due_date, due_time, kind, status,',
      'fatal, priority, recurrence, series_id, completed_at, updated_at)',
      'VALUES (@id, @title, @matterId, @ownerId, @dueDate, @dueTime, @kind, @status,',
      '@fatal, @priority, @recurrence, @seriesId, @completedAt, @updatedAt)'
    ].join(' ')).run({ ...task, fatal: task.fatal ? 1 : 0, updatedAt })
  }

  private assertTaskRelations(ownerId: string, matterId: string): void {
    const owner = this.raw.prepare('SELECT id FROM users WHERE id = ?').get(ownerId)
    if (!owner) throw new Error('Responsável não encontrado')
    if (matterId) this.findMatter(matterId)
  }

  private insertSearchEntry(type: SearchResult['type'], id: string, title: string, subtitle: string): void {
    this.raw.prepare([
      'INSERT INTO search_index (entity_type, entity_id, title, subtitle)',
      'VALUES (?, ?, ?, ?)'
    ].join(' ')).run(type, id, title, subtitle)
  }

  private adjustActiveMatters(clientId: string, delta: number, updatedAt: string): void {
    this.raw.prepare([
      'UPDATE contacts SET active_matters = MAX(0, active_matters + @delta), updated_at = @updatedAt',
      'WHERE id = @clientId AND deleted_at IS NULL'
    ].join(' ')).run({ clientId, delta, updatedAt })
  }

  private findContact(id: string): Contact {
    const row = this.raw.prepare([
      'SELECT id, name, kind, email, phone, origin, owner_id AS ownerId, notes,',
      'tags_json AS tags, active_matters AS activeMatters, last_interaction AS lastInteraction,',
      'created_at AS createdAt FROM contacts WHERE id = ? AND deleted_at IS NULL'
    ].join(' ')).get(id) as ContactRow | undefined
    if (!row) throw new Error('Contato não encontrado')
    return { ...row, tags: parseStringArray(row.tags) }
  }

  private findMatter(id: string): Matter {
    const matter = this.raw.prepare([
      'SELECT id, reference, cnj, client_id AS clientId, title, area, phase,',
      'owner_id AS ownerId, next_deadline AS nextDeadline, status, updated_at AS updatedAt',
      'FROM matters WHERE id = ? AND deleted_at IS NULL'
    ].join(' ')).get(id) as Matter | undefined
    if (!matter) throw new Error('Processo não encontrado')
    return matter
  }

  private findCalendarEvent(id: string): CalendarEvent {
    const event = this.raw.prepare([
      'SELECT id, title, date, start_time AS startTime, end_time AS endTime, type, status,',
      'owner_id AS ownerId, matter_id AS matterId',
      'FROM calendar_events WHERE id = ? AND deleted_at IS NULL'
    ].join(' ')).get(id) as CalendarEvent | undefined
    if (!event) throw new Error('Compromisso não encontrado')
    return event
  }

  private findFinancialTransaction(id: string): FinancialTransaction {
    const transaction = this.raw.prepare([
      'SELECT id, description, type, amount_cents AS amountCents, date, status, account,',
      'category, matter_id AS matterId',
      'FROM financial_transactions WHERE id = ? AND deleted_at IS NULL'
    ].join(' ')).get(id) as FinancialTransaction | undefined
    if (!transaction) throw new Error('Lançamento não encontrado')
    return transaction
  }

  private findOpportunity(id: string): Opportunity {
    const opportunity = this.raw.prepare([
      'SELECT id, client_name AS clientName, area, value_cents AS valueCents, stage,',
      'owner_id AS ownerId, last_interaction AS lastInteraction, stale_days AS staleDays',
      'FROM opportunities WHERE id = ? AND deleted_at IS NULL'
    ].join(' ')).get(id) as Opportunity | undefined
    if (!opportunity) throw new Error('Oportunidade não encontrada')
    return opportunity
  }

  private findTask(id: string): Task {
    const row = this.raw.prepare([
      'SELECT id, title, matter_id AS matterId, owner_id AS ownerId, due_date AS dueDate,',
      'due_time AS dueTime, kind, status, fatal, priority, recurrence, series_id AS seriesId,',
      'completed_at AS completedAt',
      'FROM tasks WHERE id = ? AND deleted_at IS NULL'
    ].join(' ')).get(id) as TaskRow | undefined
    if (!row) throw new Error('Tarefa não encontrada')
    return { ...row, fatal: row.fatal === 1 }
  }

  private audit(entityType: string, entityId: string, action: string, payload: unknown): void {
    this.raw.prepare([
      'INSERT INTO audit_events (id, entity_type, entity_id, action, actor_id, payload_json, created_at)',
      'VALUES (?, ?, ?, ?, ?, ?, ?)'
    ].join(' ')).run(
      randomUUID(),
      entityType,
      entityId,
      action,
      'usr-marina',
      JSON.stringify(payload),
      new Date().toISOString()
    )
  }
}

export function createDatabase(path: string, options: DatabaseOptions = {}): LegalDatabase {
  return new SqliteLegalDatabase(path, options)
}
