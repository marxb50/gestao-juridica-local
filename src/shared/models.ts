export type Theme = 'light' | 'dark'

export type Role = 'manager' | 'lawyer' | 'assistant' | 'finance'

export interface User {
  id: string
  name: string
  initials: string
  role: Role
  color: string
}

export type ContactKind = 'person' | 'company'

export interface Contact {
  id: string
  name: string
  kind: ContactKind
  email: string
  phone: string
  origin: string
  ownerId: string
  notes: string
  tags: string[]
  activeMatters: number
  lastInteraction: string
  createdAt: string
}

export type MatterStatus = 'active' | 'closing' | 'archived'

export interface Matter {
  id: string
  reference: string
  cnj: string | null
  clientId: string | null
  title: string
  area: string
  phase: string
  ownerId: string
  nextDeadline: string | null
  status: MatterStatus
  updatedAt: string
}

export interface MatterInput {
  clientId: string
  title: string
  area: string
  phase: string
  ownerId: string
  cnj: string
  nextDeadline: string
}

export type TaskStatus = 'pending' | 'completed'
export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly'

export interface Task {
  id: string
  title: string
  matterId: string | null
  ownerId: string
  dueDate: string
  dueTime: string | null
  kind: string
  status: TaskStatus
  fatal: boolean
  priority: 'normal' | 'important' | 'urgent'
  recurrence: TaskRecurrence
  seriesId: string | null
  completedAt: string | null
}

export interface TaskInput {
  title: string
  matterId: string
  ownerId: string
  dueDate: string
  dueTime: string
  kind: string
  fatal: boolean
  priority: Task['priority']
  recurrence: TaskRecurrence
}

export interface AuditEvent {
  id: string
  entityType: 'contact' | 'matter' | 'task' | 'opportunity' | 'calendar_event' | 'financial_transaction'
  entityId: string
  action: 'created' | 'updated' | 'deleted' | 'completed' | 'stage_changed'
  actorId: string
  payload: Record<string, unknown>
  createdAt: string
}

export type OpportunityStage = 'inbox' | 'diagnosis' | 'proposal' | 'closing'

export interface Opportunity {
  id: string
  clientName: string
  area: string
  valueCents: number
  stage: OpportunityStage
  ownerId: string
  lastInteraction: string
  staleDays: number
}

export type CalendarEventType = 'commitment' | 'deadline' | 'task'

export interface CalendarEvent {
  id: string
  title: string
  date: string
  startTime: string
  endTime: string
  type: CalendarEventType
  status: TaskStatus
  ownerId: string
  matterId: string | null
}

export interface CalendarEventInput {
  title: string
  date: string
  startTime: string
  endTime: string
  type: CalendarEventType
  ownerId: string
  matterId: string
}

export type TransactionType = 'income' | 'expense'

export interface FinancialTransaction {
  id: string
  description: string
  type: TransactionType
  amountCents: number
  date: string
  status: 'planned' | 'paid' | 'overdue'
  account: string
  category: string
  matterId: string | null
}

export interface FinancialTransactionInput {
  description: string
  type: TransactionType
  amountCents: number
  date: string
  status: FinancialTransaction['status']
  account: string
  category: string
  matterId: string
}

export interface DashboardMetrics {
  tasksToday: number
  overdueTasks: number
  weekCommitments: number
  receivableCents: number
  opportunityValueCents: number
  monthIncomeCents: number
  monthExpenseCents: number
  monthResultCents: number
  activeMatters: number
}

export interface AppMeta {
  officeName: string
  environment: 'demo' | 'production'
  demoDate: string
  appVersion: string
}

export interface AppSnapshot {
  meta: AppMeta
  users: User[]
  contacts: Contact[]
  matters: Matter[]
  tasks: Task[]
  auditEvents: AuditEvent[]
  opportunities: Opportunity[]
  calendarEvents: CalendarEvent[]
  transactions: FinancialTransaction[]
  metrics: DashboardMetrics
}

export interface ContactInput {
  name: string
  kind: ContactKind
  email: string
  phone: string
  origin: string
  ownerId: string
  notes: string
}

export interface SearchResult {
  id: string
  type: 'contact' | 'matter' | 'task'
  title: string
  subtitle: string
}

export interface ExportFileInput {
  suggestedName: string
  content: string
}

export type ExportFileResult =
  | { status: 'saved'; filePath: string }
  | { status: 'cancelled' }

export type DataBackupResult =
  | { status: 'saved'; filePath: string }
  | { status: 'cancelled' }

export type DataRestoreResult =
  | { status: 'restored'; snapshot: AppSnapshot }
  | { status: 'cancelled' }

export interface DesktopBridge {
  getSnapshot: () => Promise<AppSnapshot>
  createContact: (input: ContactInput) => Promise<Contact>
  updateContact: (id: string, input: ContactInput) => Promise<Contact>
  deleteContact: (id: string) => Promise<void>
  createMatter: (input: MatterInput) => Promise<Matter>
  updateMatter: (id: string, input: MatterInput) => Promise<Matter>
  deleteMatter: (id: string) => Promise<void>
  createCalendarEvent: (input: CalendarEventInput) => Promise<CalendarEvent>
  updateCalendarEvent: (id: string, input: CalendarEventInput) => Promise<CalendarEvent>
  deleteCalendarEvent: (id: string) => Promise<void>
  createFinancialTransaction: (input: FinancialTransactionInput) => Promise<FinancialTransaction>
  updateFinancialTransaction: (id: string, input: FinancialTransactionInput) => Promise<FinancialTransaction>
  deleteFinancialTransaction: (id: string) => Promise<void>
  createTask: (input: TaskInput) => Promise<Task>
  updateTask: (id: string, input: TaskInput) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
  moveOpportunity: (id: string, stage: OpportunityStage) => Promise<Opportunity>
  completeTask: (id: string) => Promise<Task>
  search: (query: string) => Promise<SearchResult[]>
  saveExport: (input: ExportFileInput) => Promise<ExportFileResult>
  saveDataBackup: () => Promise<DataBackupResult>
  restoreDataBackup: () => Promise<DataRestoreResult>
  resetAllData: (confirmation: 'RESETAR') => Promise<AppSnapshot>
  getHealth: () => Promise<{ ok: true; version: string }>
}
