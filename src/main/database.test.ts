import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createDatabase as createDatabaseWithClock,
  type DatabaseOptions,
  type LegalDatabase
} from './database'

function createDatabase(path: string, options: DatabaseOptions = {}): LegalDatabase {
  return createDatabaseWithClock(path, { referenceDate: '2026-08-10', ...options })
}

describe('LegalDatabase', () => {
  let database: LegalDatabase | undefined
  const temporaryDirectories: string[] = []

  afterEach(() => {
    database?.close()
    database = undefined
    for (const directory of temporaryDirectories.splice(0)) {
      if (directory.startsWith(join(tmpdir(), 'legaldesk-database-'))) {
        rmSync(directory, { recursive: true, force: true })
      }
    }
  })

  it('seeds a coherent legal office snapshot', () => {
    database = createDatabase(':memory:')

    const snapshot = database.getSnapshot()

    expect(snapshot.meta.officeName).toBe('Aurora Legal — Demonstração')
    expect(snapshot.users).toEqual([
      expect.objectContaining({ id: 'usr-marina', name: 'Equipe Demo', initials: 'ED' })
    ])
    expect(snapshot.users).toHaveLength(1)
    expect(new Set([
      ...snapshot.contacts.map((item) => item.ownerId),
      ...snapshot.matters.map((item) => item.ownerId),
      ...snapshot.tasks.map((item) => item.ownerId),
      ...snapshot.opportunities.map((item) => item.ownerId),
      ...snapshot.calendarEvents.map((item) => item.ownerId)
    ])).toEqual(new Set(['usr-marina']))
    expect(snapshot.contacts).toHaveLength(14)
    expect(snapshot.matters).toHaveLength(6)
    expect(snapshot.opportunities).toHaveLength(10)
    expect(snapshot.metrics.opportunityValueCents).toBe(17_190_000)
    expect(snapshot.metrics.tasksToday).toBe(4)
    expect(snapshot.metrics.overdueTasks).toBe(3)
    expect(snapshot.metrics.monthResultCents).toBe(766_000)
  })

  it('uses an injected civil date and shifts a fresh demonstration schedule', () => {
    database = createDatabase(':memory:', { referenceDate: '2031-02-03' })

    const snapshot = database.getSnapshot()
    expect(snapshot.meta.demoDate).toBe('2031-02-03')
    expect(snapshot.metrics.tasksToday).toBe(4)
    expect(snapshot.metrics.overdueTasks).toBe(3)
    expect(snapshot.tasks.find((task) => task.id === 'task-orbe-review')?.dueDate).toBe('2031-02-03')
    expect(database.createMatter({
      clientId: '',
      title: 'Processo no ano operacional',
      area: 'Cível',
      phase: 'Pré-processual',
      ownerId: 'usr-marina',
      cnj: '',
      nextDeadline: ''
    }).reference).toMatch(/^2031-/)
  })

  it('creates and finds a contact using accent-insensitive search', () => {
    database = createDatabase(':memory:')

    const created = database.createContact({
      name: 'Ágata Soluções Ltda.',
      kind: 'company',
      email: 'agata@example.com',
      phone: '(11) 5555-0199',
      origin: 'Indicação',
      ownerId: 'usr-marina',
      notes: 'Contato criado no teste'
    })

    expect(created.name).toBe('Ágata Soluções Ltda.')
    expect(database.search('agata')).toContainEqual(
      expect.objectContaining({ id: created.id, type: 'contact' })
    )
  })

  it('creates a matter, indexes it and updates the client portfolio', () => {
    database = createDatabase(':memory:')

    const created = database.createMatter({
      clientId: 'contact-orbe',
      title: 'Ação de obrigação de fazer',
      area: 'Cível',
      phase: 'Conhecimento',
      ownerId: 'usr-marina',
      cnj: '0001234-56.2026.8.26.0100',
      nextDeadline: '2026-08-18'
    })

    const snapshot = database.getSnapshot()
    expect(created.reference).toMatch(/^2026-\d{3}$/)
    expect(snapshot.matters).toContainEqual(expect.objectContaining({ id: created.id }))
    expect(snapshot.contacts.find((item) => item.id === 'contact-orbe')?.activeMatters).toBe(2)
    expect(database.search('obrigacao')).toContainEqual(
      expect.objectContaining({ id: created.id, type: 'matter' })
    )
  })

  it('creates a new matter without forcing a client relationship', () => {
    database = createDatabase(':memory:')

    const created = database.createMatter({
      clientId: '',
      title: 'Projeto novo sem cliente',
      area: 'Cível',
      phase: 'Pré-processual',
      ownerId: 'usr-marina',
      cnj: '',
      nextDeadline: ''
    })

    expect(created.clientId).toBeNull()
    expect(database.getSnapshot().matters).toContainEqual(expect.objectContaining({
      id: created.id,
      clientId: null
    }))
  })

  it('creates a calendar event linked to a matter', () => {
    database = createDatabase(':memory:')

    const created = database.createCalendarEvent({
      title: 'Audiência de conciliação',
      date: '2026-08-14',
      startTime: '14:00',
      endTime: '15:00',
      type: 'commitment',
      ownerId: 'usr-marina',
      matterId: 'matter-orbe'
    })

    expect(created.status).toBe('pending')
    expect(database.getSnapshot().calendarEvents).toContainEqual(created)
  })

  it('creates a financial transaction and recalculates monthly metrics', () => {
    database = createDatabase(':memory:')
    const before = database.getSnapshot().metrics.monthExpenseCents

    const created = database.createFinancialTransaction({
      description: 'Custas processuais',
      type: 'expense',
      amountCents: 12500,
      date: '2026-08-09',
      status: 'paid',
      account: 'Conta principal',
      category: 'Custas',
      matterId: 'matter-orbe'
    })

    const after = database.getSnapshot()
    expect(after.transactions).toContainEqual(created)
    expect(after.metrics.monthExpenseCents).toBe(before + 12500)
  })

  it('edits and removes persistent records without leaving them in the snapshot', () => {
    database = createDatabase(':memory:')
    const handle = database

    const contact = database.createContact({
      name: 'Contato temporário',
      kind: 'person',
      email: 'temporario@example.test',
      phone: '',
      origin: 'Teste',
      ownerId: 'usr-marina',
      notes: ''
    })
    const updatedContact = database.updateContact(contact.id, {
      name: 'Contato editado',
      kind: 'person',
      email: 'editado@example.test',
      phone: '(11) 90000-0000',
      origin: 'Site',
      ownerId: 'usr-marina',
      notes: 'Atualizado'
    })
    expect(updatedContact.name).toBe('Contato editado')

    const matter = database.createMatter({
      clientId: contact.id,
      title: 'Processo editável',
      area: 'Cível',
      phase: 'Conhecimento',
      ownerId: 'usr-marina',
      cnj: '',
      nextDeadline: ''
    })
    const updatedMatter = database.updateMatter(matter.id, {
      clientId: contact.id,
      title: 'Processo atualizado',
      area: 'Empresarial',
      phase: 'Execução',
      ownerId: 'usr-marina',
      cnj: '0000000-00.2026.8.26.0000',
      nextDeadline: '2026-08-20'
    })
    expect(updatedMatter.title).toBe('Processo atualizado')

    const event = database.createCalendarEvent({
      title: 'Evento editável',
      date: '2026-08-20',
      startTime: '09:00',
      endTime: '10:00',
      type: 'commitment',
      ownerId: 'usr-marina',
      matterId: matter.id
    })
    expect(database.updateCalendarEvent(event.id, {
      title: 'Evento atualizado',
      date: '2026-08-21',
      startTime: '11:00',
      endTime: '12:00',
      type: 'deadline',
      ownerId: 'usr-marina',
      matterId: matter.id
    }).title).toBe('Evento atualizado')

    const transaction = database.createFinancialTransaction({
      description: 'Lançamento editável',
      type: 'expense',
      amountCents: 1000,
      date: '2026-08-20',
      status: 'planned',
      account: 'Conta principal',
      category: 'Teste',
      matterId: matter.id
    })
    expect(database.updateFinancialTransaction(transaction.id, {
      description: 'Lançamento atualizado',
      type: 'income',
      amountCents: 2000,
      date: '2026-08-21',
      status: 'paid',
      account: 'Caixa',
      category: 'Honorários',
      matterId: matter.id
    }).description).toBe('Lançamento atualizado')

    expect(() => handle.deleteContact(contact.id)).toThrow('processos ativos')
    database.deleteCalendarEvent(event.id)
    database.deleteFinancialTransaction(transaction.id)
    database.deleteMatter(matter.id)
    database.deleteContact(contact.id)
    expect(database.getSnapshot().matters).not.toContainEqual(expect.objectContaining({ id: matter.id }))
    expect(database.getSnapshot().calendarEvents).not.toContainEqual(expect.objectContaining({ id: event.id }))
    expect(database.getSnapshot().transactions).not.toContainEqual(expect.objectContaining({ id: transaction.id }))
    expect(database.getSnapshot().contacts).not.toContainEqual(expect.objectContaining({ id: contact.id }))
  })

  it('moves an opportunity and completes a task exactly once', () => {
    database = createDatabase(':memory:')
    const before = database.getSnapshot()

    database.moveOpportunity('opp-nuvem', 'proposal')
    database.completeTask('task-orbe-review')
    database.completeTask('task-orbe-review')

    const after = database.getSnapshot()
    expect(after.opportunities.find((item) => item.id === 'opp-nuvem')?.stage).toBe('proposal')
    expect(after.metrics.tasksToday).toBe(before.metrics.tasksToday - 1)
    expect(after.tasks.find((item) => item.id === 'task-orbe-review')?.status).toBe('completed')
  })

  it('creates, edits and soft-deletes a pending task with visible audit history', () => {
    database = createDatabase(':memory:')
    const created = database.createTask({
      title: 'Preparar réplica',
      matterId: 'matter-ipe',
      ownerId: 'usr-marina',
      dueDate: '2026-08-18',
      dueTime: '13:30',
      kind: 'Prazo',
      fatal: true,
      priority: 'urgent',
      recurrence: 'none'
    })

    const updated = database.updateTask(created.id, {
      title: 'Preparar réplica revisada',
      matterId: 'matter-ipe',
      ownerId: 'usr-marina',
      dueDate: '2026-08-19',
      dueTime: '',
      kind: 'Revisão',
      fatal: false,
      priority: 'important',
      recurrence: 'weekly'
    })
    expect(updated).toEqual(expect.objectContaining({
      title: 'Preparar réplica revisada',
      dueTime: null,
      recurrence: 'weekly',
      seriesId: created.id
    }))

    database.deleteTask(created.id)
    const snapshot = database.getSnapshot()
    expect(snapshot.tasks).not.toContainEqual(expect.objectContaining({ id: created.id }))
    const taskEvents = snapshot.auditEvents.filter((event) => event.entityId === created.id)
    expect(taskEvents.map((event) => event.action))
      .toEqual(['deleted', 'updated', 'created'])
    expect(taskEvents.every((event) => event.actorId === 'usr-marina')).toBe(true)
  })

  it('completes a recurring task once and creates one immutable next occurrence', () => {
    database = createDatabase(':memory:')
    const recurring = database.createTask({
      title: 'Revisão semanal do processo',
      matterId: 'matter-orbe',
      ownerId: 'usr-marina',
      dueDate: '2026-08-10',
      dueTime: '09:00',
      kind: 'Revisão',
      fatal: false,
      priority: 'normal',
      recurrence: 'weekly'
    })

    database.completeTask(recurring.id)
    database.completeTask(recurring.id)

    const occurrences = database.getSnapshot().tasks.filter((task) => task.seriesId === recurring.id)
    expect(occurrences).toHaveLength(2)
    expect(occurrences).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: recurring.id, status: 'completed', dueDate: '2026-08-10' }),
      expect.objectContaining({ status: 'pending', dueDate: '2026-08-17', recurrence: 'weekly' })
    ]))
    expect(() => database?.updateTask(recurring.id, {
      title: 'Não deve mudar',
      matterId: 'matter-orbe',
      ownerId: 'usr-marina',
      dueDate: '2026-08-10',
      dueTime: '09:00',
      kind: 'Revisão',
      fatal: false,
      priority: 'normal',
      recurrence: 'weekly'
    })).toThrow('concluída')
  })

  it('does not duplicate a recurring occurrence after reopening the database', () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    database = createDatabase(databasePath)
    const recurring = database.createTask({
      title: 'Controle diário reiniciável',
      matterId: '',
      ownerId: 'usr-marina',
      dueDate: '2026-08-10',
      dueTime: '',
      kind: 'Controle',
      fatal: false,
      priority: 'normal',
      recurrence: 'daily'
    })
    database.completeTask(recurring.id)
    database.close()

    database = createDatabase(databasePath)
    database.completeTask(recurring.id)
    expect(database.getSnapshot().tasks.filter((task) => task.seriesId === recurring.id))
      .toHaveLength(2)
  })

  it('preserves the original monthly day after a short month', () => {
    database = createDatabase(':memory:')
    const january = database.createTask({
      title: 'Fechamento no último dia',
      matterId: '',
      ownerId: 'usr-marina',
      dueDate: '2026-01-31',
      dueTime: '',
      kind: 'Fechamento',
      fatal: false,
      priority: 'normal',
      recurrence: 'monthly'
    })
    database.completeTask(january.id)
    const february = database.getSnapshot().tasks.find(
      (task) => task.seriesId === january.id && task.status === 'pending'
    )
    expect(february?.dueDate).toBe('2026-02-28')

    database.completeTask(february?.id ?? '')
    expect(database.getSnapshot().tasks).toContainEqual(expect.objectContaining({
      seriesId: january.id,
      status: 'pending',
      dueDate: '2026-03-31'
    }))
  })

  it('starts a new monthly anchor when a generated occurrence changes frequency', () => {
    database = createDatabase(':memory:')
    const daily = database.createTask({
      title: 'Rotina que muda de frequência',
      matterId: '',
      ownerId: 'usr-marina',
      dueDate: '2026-02-27',
      dueTime: '',
      kind: 'Controle',
      fatal: false,
      priority: 'normal',
      recurrence: 'daily'
    })
    database.completeTask(daily.id)
    const generated = database.getSnapshot().tasks.find(
      (task) => task.seriesId === daily.id && task.status === 'pending'
    )
    if (!generated) throw new Error('Ocorrência diária não foi criada no teste.')

    const monthly = database.updateTask(generated.id, {
      title: generated.title,
      matterId: '',
      ownerId: generated.ownerId,
      dueDate: '2026-02-28',
      dueTime: '',
      kind: generated.kind,
      fatal: generated.fatal,
      priority: generated.priority,
      recurrence: 'monthly'
    })
    expect(monthly.seriesId).toBe(monthly.id)
    database.completeTask(monthly.id)
    expect(database.getSnapshot().tasks).toContainEqual(expect.objectContaining({
      seriesId: monthly.id,
      status: 'pending',
      dueDate: '2026-03-28'
    }))
  })

  it('returns the complete audit history instead of silently truncating it', () => {
    database = createDatabase(':memory:')
    for (let index = 0; index < 205; index += 1) {
      database.createTask({
        title: `Tarefa auditada ${index}`,
        matterId: '',
        ownerId: 'usr-marina',
        dueDate: '2026-08-20',
        dueTime: '',
        kind: 'Controle',
        fatal: false,
        priority: 'normal',
        recurrence: 'none'
      })
    }
    expect(database.getSnapshot().auditEvents).toHaveLength(205)
  })

  it('persists a versioned WAL database that passes SQLite quick_check', () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    database = createDatabase(databasePath)

    const inspection = new Database(databasePath, { readonly: true })
    try {
      expect(inspection.pragma('user_version', { simple: true })).toBe(5)
      expect(inspection.pragma('journal_mode', { simple: true })).toBe('wal')
      expect(inspection.pragma('quick_check', { simple: true })).toBe('ok')
    } finally {
      inspection.close()
    }
  })

  it('keeps the audit trail append-only at the SQLite boundary', () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    database = createDatabase(databasePath)
    const created = database.createTask({
      title: 'Preservar histórico',
      matterId: '',
      ownerId: 'usr-marina',
      dueDate: '2026-08-20',
      dueTime: '',
      kind: 'Controle',
      fatal: false,
      priority: 'normal',
      recurrence: 'none'
    })
    database.close()
    database = undefined

    const inspection = new Database(databasePath)
    try {
      const event = inspection.prepare(
        'SELECT id FROM audit_events WHERE entity_type = ? AND entity_id = ?'
      ).get('task', created.id) as { id: string }
      expect(() => inspection.prepare('UPDATE audit_events SET action = ? WHERE id = ?')
        .run('tampered', event.id)).toThrow('append-only')
      expect(() => inspection.prepare('DELETE FROM audit_events WHERE id = ?')
        .run(event.id)).toThrow('append-only')
    } finally {
      inspection.close()
    }
  })

  it('migrates a genuine version 3 schema without losing tasks or audit events', () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    const legacy = new Database(databasePath)
    legacy.pragma('foreign_keys = OFF')
    legacy.exec([
      'CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
      'CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, initials TEXT NOT NULL, role TEXT NOT NULL, color TEXT NOT NULL, sort_order INTEGER NOT NULL);',
      "CREATE TABLE contacts (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT 'office-demo', name TEXT NOT NULL, kind TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, origin TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), notes TEXT NOT NULL, tags_json TEXT NOT NULL, active_matters INTEGER NOT NULL DEFAULT 0, last_interaction TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);",
      "CREATE TABLE matters (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT 'office-demo', reference TEXT NOT NULL UNIQUE, cnj TEXT, client_id TEXT REFERENCES contacts(id), title TEXT NOT NULL, area TEXT NOT NULL, phase TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), next_deadline TEXT, status TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);",
      "CREATE TABLE tasks (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT 'office-demo', title TEXT NOT NULL, matter_id TEXT REFERENCES matters_v1(id), owner_id TEXT NOT NULL REFERENCES users(id), due_date TEXT NOT NULL, due_time TEXT, kind TEXT NOT NULL, status TEXT NOT NULL, fatal INTEGER NOT NULL DEFAULT 0, priority TEXT NOT NULL, completed_at TEXT, updated_at TEXT NOT NULL, deleted_at TEXT);",
      "CREATE TABLE opportunities (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT 'office-demo', client_name TEXT NOT NULL, area TEXT NOT NULL, value_cents INTEGER NOT NULL, stage TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), last_interaction TEXT NOT NULL, stale_days INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, deleted_at TEXT);",
      "CREATE TABLE calendar_events (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT 'office-demo', title TEXT NOT NULL, date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL, type TEXT NOT NULL, status TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id), matter_id TEXT REFERENCES matters_v1(id), deleted_at TEXT);",
      "CREATE TABLE financial_transactions (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT 'office-demo', description TEXT NOT NULL, type TEXT NOT NULL, amount_cents INTEGER NOT NULL, date TEXT NOT NULL, status TEXT NOT NULL, account TEXT NOT NULL, category TEXT NOT NULL, matter_id TEXT REFERENCES matters_v1(id), deleted_at TEXT);",
      "CREATE TABLE audit_events (id TEXT PRIMARY KEY, office_id TEXT NOT NULL DEFAULT 'office-demo', entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, action TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL);",
      "CREATE VIRTUAL TABLE search_index USING fts5(entity_type, entity_id UNINDEXED, title, subtitle, tokenize='unicode61 remove_diacritics 2');",
      "INSERT INTO app_meta (key, value) VALUES ('seed_version', '1');",
      "INSERT INTO users (id, name, initials, role, color, sort_order) VALUES ('usr-marina', 'Equipe Demo', 'ED', 'manager', '#126b5f', 0);",
      "INSERT INTO matters (id, reference, title, area, phase, owner_id, status, updated_at) VALUES ('legacy-matter', '2026-001', 'Processo preservado', 'Cível', 'Conhecimento', 'usr-marina', 'active', '2026-08-09T12:00:00.000Z');",
      "INSERT INTO tasks (id, title, matter_id, owner_id, due_date, kind, status, priority, updated_at) VALUES ('legacy-task', 'Tarefa preservada', 'legacy-matter', 'usr-marina', '2026-08-10', 'Prazo', 'pending', 'normal', '2026-08-09T12:00:00.000Z');",
      "INSERT INTO audit_events (id, entity_type, entity_id, action, payload_json, created_at) VALUES ('legacy-audit', 'task', 'legacy-task', 'created', '{\"title\":\"Tarefa preservada\"}', '2026-08-09T12:00:00.000Z');",
      'PRAGMA user_version = 3;'
    ].join('\n'))
    legacy.close()

    database = createDatabase(databasePath)
    const snapshot = database.getSnapshot()
    expect(snapshot.tasks).toContainEqual(expect.objectContaining({
      id: 'legacy-task',
      recurrence: 'none',
      seriesId: null
    }))
    expect(snapshot.auditEvents).toContainEqual(expect.objectContaining({
      id: 'legacy-audit',
      actorId: 'usr-marina'
    }))

    const inspection = new Database(databasePath, { readonly: true })
    try {
      expect(inspection.pragma('user_version', { simple: true })).toBe(5)
      expect(inspection.pragma('quick_check', { simple: true })).toBe('ok')
      expect(inspection.pragma('foreign_key_check')).toEqual([])
      expect((inspection.pragma('table_info(tasks)') as Array<{ name: string }>).map((item) => item.name))
        .toEqual(expect.arrayContaining(['recurrence', 'series_id']))
      expect((inspection.pragma('table_info(audit_events)') as Array<{ name: string }>).map((item) => item.name))
        .toContain('actor_id')
      expect(inspection.prepare(
        "SELECT count(*) AS total FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'audit_events_prevent_%'"
      ).get()).toEqual({ total: 2 })
      for (const table of ['tasks', 'calendar_events', 'financial_transactions']) {
        expect((inspection.pragma(`foreign_key_list(${table})`) as Array<{ table: string }>).map((item) => item.table))
          .toContain('matters')
        expect((inspection.pragma(`foreign_key_list(${table})`) as Array<{ table: string }>).map((item) => item.table))
          .not.toContain('matters_v1')
      }
    } finally {
      inspection.close()
    }
  })

  it('migrates an existing schema before accepting an unlinked matter', () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    const seededDatabase = createDatabase(databasePath)
    seededDatabase.close()

    const legacyHandle = new Database(databasePath)
    legacyHandle.pragma('user_version = 1')
    legacyHandle.close()

    database = createDatabase(databasePath)
    const migratedInspection = new Database(databasePath, { readonly: true })
    try {
      expect(migratedInspection.pragma('user_version', { simple: true })).toBe(5)
      expect(migratedInspection.prepare('SELECT id, name FROM users ORDER BY id').all()).toEqual([
        { id: 'usr-marina', name: 'Equipe Demo' }
      ])
    } finally {
      migratedInspection.close()
    }
    expect(database.createMatter({
      clientId: '',
      title: 'Migração sem cliente',
      area: 'Cível',
      phase: 'Pré-processual',
      ownerId: 'usr-marina',
      cnj: '',
      nextDeadline: ''
    }).clientId).toBeNull()
  })

  it('collapses legacy team members into Equipe Demo without losing records', () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    const seededDatabase = createDatabase(databasePath)
    seededDatabase.close()

    const legacyHandle = new Database(databasePath)
    legacyHandle.prepare([
      'INSERT INTO users (id, name, initials, role, color, sort_order)',
      "VALUES ('usr-caio', 'Caio Neri', 'CN', 'lawyer', '#c77b2a', 1),",
      "('usr-bia', 'Bia Tavares', 'BT', 'assistant', '#7556a8', 2)"
    ].join(' ')).run()
    legacyHandle.exec([
      "UPDATE contacts SET owner_id = 'usr-caio' WHERE id = 'contact-ipe';",
      "UPDATE matters SET owner_id = 'usr-caio' WHERE id = 'matter-ipe';",
      "UPDATE tasks SET owner_id = 'usr-bia' WHERE id = 'task-nuvem-followup';",
      "UPDATE opportunities SET owner_id = 'usr-caio' WHERE id = 'opp-lumen';",
      "UPDATE calendar_events SET owner_id = 'usr-bia' WHERE id = 'event-6';",
      'PRAGMA user_version = 2;'
    ].join('\n'))
    legacyHandle.close()

    database = createDatabase(databasePath)
    const snapshot = database.getSnapshot()
    expect(snapshot.users).toHaveLength(1)
    expect(snapshot.users[0]).toEqual(expect.objectContaining({ id: 'usr-marina', name: 'Equipe Demo' }))
    expect(new Set([
      ...snapshot.contacts.map((item) => item.ownerId),
      ...snapshot.matters.map((item) => item.ownerId),
      ...snapshot.tasks.map((item) => item.ownerId),
      ...snapshot.opportunities.map((item) => item.ownerId),
      ...snapshot.calendarEvents.map((item) => item.ownerId)
    ])).toEqual(new Set(['usr-marina']))
  })

  it('backs up and restores the complete database without keeping newer records', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    const backupPath = join(directory, 'legaldesk-dados.jurislocal')
    database = createDatabase(databasePath)

    database.createContact({
      name: 'Cliente presente no backup',
      kind: 'person',
      email: 'backup@example.test',
      phone: '',
      origin: 'Teste',
      ownerId: 'usr-marina',
      notes: ''
    })
    await database.backupTo(backupPath)
    database.createContact({
      name: 'Cliente criado depois',
      kind: 'person',
      email: 'depois@example.test',
      phone: '',
      origin: 'Teste',
      ownerId: 'usr-marina',
      notes: ''
    })

    const restored = await database.restoreFrom(backupPath)

    expect(restored.contacts).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Cliente presente no backup' })
    ]))
    expect(restored.contacts).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Cliente criado depois' })
    ]))
    const inspection = new Database(databasePath, { readonly: true })
    try {
      expect(inspection.pragma('quick_check', { simple: true })).toBe('ok')
      expect(inspection.pragma('foreign_key_check')).toEqual([])
    } finally {
      inspection.close()
    }
  })

  it('resets every office record and stays empty after reopening', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    database = createDatabase(databasePath)

    const resetSnapshot = await database.resetAllData()

    expect(resetSnapshot.users).toEqual([
      expect.objectContaining({ id: 'usr-marina', name: 'Equipe Demo' })
    ])
    expect(resetSnapshot.contacts).toEqual([])
    expect(resetSnapshot.matters).toEqual([])
    expect(resetSnapshot.tasks).toEqual([])
    expect(resetSnapshot.opportunities).toEqual([])
    expect(resetSnapshot.calendarEvents).toEqual([])
    expect(resetSnapshot.transactions).toEqual([])
    expect(resetSnapshot.auditEvents).toEqual([])

    database.close()
    database = createDatabase(databasePath)
    expect(database.getSnapshot().contacts).toEqual([])
    expect(database.getSnapshot().matters).toEqual([])
    expect(database.getSnapshot().users).toHaveLength(1)
  })

  it('rejects an unrelated SQLite file without changing the active database', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'legaldesk-database-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'gestao-juridica.sqlite3')
    const unrelatedPath = join(directory, 'unrelated.sqlite3')
    database = createDatabase(databasePath)
    const sentinel = database.createContact({
      name: 'Registro que deve permanecer',
      kind: 'person',
      email: '',
      phone: '',
      origin: 'Teste',
      ownerId: 'usr-marina',
      notes: ''
    })
    const unrelated = new Database(unrelatedPath)
    unrelated.exec('CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT);')
    unrelated.close()

    await expect(database.restoreFrom(unrelatedPath)).rejects.toThrow('não pertence a esta aplicação')
    expect(database.getSnapshot().contacts).toContainEqual(expect.objectContaining({ id: sentinel.id }))
  })
})
