import { useMemo, useState } from 'react'
import {
  CalendarClock,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  History,
  Pencil,
  Plus,
  Repeat2,
  Search,
  Trash2
} from 'lucide-react'
import type { AuditEvent, Matter, Task } from '../../shared/models'
import { formatDate, formatRelativeDate, normalizeSearchText, taskTone } from '../lib/format'
import { EmptyState, PageHeader, SegmentedControl, StatusBadge } from '../components/Ui'

interface ActivitiesPageProps {
  tasks: Task[]
  matters: Matter[]
  auditEvents: AuditEvent[]
  referenceDate: string
  onNewTask: () => void
  onEditTask: (task: Task) => void
  onDeleteTask: (id: string) => Promise<void>
  onCompleteTask: (task: Task) => Promise<void>
}

type ActivityView = 'pending' | 'completed' | 'history'

const recurrenceLabels: Record<Task['recurrence'], string> = {
  none: 'Sem repetição',
  daily: 'Diária',
  weekly: 'Semanal',
  monthly: 'Mensal'
}

const priorityLabels: Record<Task['priority'], string> = {
  normal: 'Normal',
  important: 'Importante',
  urgent: 'Urgente'
}

const actionLabels: Record<AuditEvent['action'], string> = {
  created: 'Registro criado',
  updated: 'Registro atualizado',
  deleted: 'Registro excluído',
  completed: 'Tarefa concluída',
  stage_changed: 'Etapa alterada'
}

const entityLabels: Record<AuditEvent['entityType'], string> = {
  contact: 'Contato',
  matter: 'Processo',
  task: 'Tarefa',
  opportunity: 'Oportunidade',
  calendar_event: 'Compromisso',
  financial_transaction: 'Lançamento'
}

function auditActionLabel(event: AuditEvent): string {
  if (event.entityType === 'task') {
    if (event.action === 'created') return 'Tarefa criada'
    if (event.action === 'updated') return 'Tarefa atualizada'
    if (event.action === 'deleted') return 'Tarefa excluída'
  }
  return actionLabels[event.action]
}

function payloadText(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key]
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function auditSubject(event: AuditEvent, tasks: Task[], matters: Matter[]): string {
  const payloadSubject = ['title', 'name', 'description', 'reference']
    .map((key) => payloadText(event.payload, key))
    .find((value): value is string => value !== null)
  if (payloadSubject) return payloadSubject

  if (event.entityType === 'task') return tasks.find((task) => task.id === event.entityId)?.title ?? 'Tarefa removida'
  if (event.entityType === 'matter') return matters.find((matter) => matter.id === event.entityId)?.title ?? 'Processo removido'
  return `${entityLabels[event.entityType]} · ${event.entityId}`
}

function auditDetailItems(event: AuditEvent, tasks: Task[]): string[] {
  const details: string[] = []
  const dueDate = payloadText(event.payload, 'dueDate')
  const recurrence = payloadText(event.payload, 'recurrence')
  const sourceTaskId = payloadText(event.payload, 'sourceTaskId')

  if (dueDate) details.push(`Vencimento: ${formatDate(dueDate)}`)
  if (recurrence && recurrence in recurrenceLabels) {
    details.push(`Recorrência: ${recurrenceLabels[recurrence as Task['recurrence']]}`)
  }
  if (sourceTaskId) {
    const sourceTask = tasks.find((task) => task.id === sourceTaskId)
    details.push(sourceTask
      ? `Origem: conclusão de ${sourceTask.title}`
      : 'Origem: conclusão da ocorrência anterior')
  }

  return details
}

function formatAuditTimestamp(value: string): string {
  const timestamp = new Date(value)
  if (Number.isNaN(timestamp.getTime())) return 'Data não disponível'
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(timestamp)
}

function taskSort(left: Task, right: Task): number {
  if (left.status === 'completed' && right.status === 'completed') {
    return (right.completedAt ?? right.dueDate).localeCompare(left.completedAt ?? left.dueDate)
  }
  return `${left.dueDate}T${left.dueTime ?? '23:59'}`.localeCompare(`${right.dueDate}T${right.dueTime ?? '23:59'}`)
}

export function ActivitiesPage({
  tasks,
  matters,
  auditEvents,
  referenceDate,
  onNewTask,
  onEditTask,
  onDeleteTask,
  onCompleteTask
}: ActivitiesPageProps): React.JSX.Element {
  const [view, setView] = useState<ActivityView>('pending')
  const [query, setQuery] = useState('')
  const [matterFilter, setMatterFilter] = useState('all')
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const pendingTasks = tasks.filter((task) => task.status === 'pending')
  const completedTasks = tasks.filter((task) => task.status === 'completed')
  const overdueCount = pendingTasks.filter((task) => task.dueDate < referenceDate).length
  const todayCount = pendingTasks.filter((task) => task.dueDate === referenceDate).length
  const upcomingCount = pendingTasks.filter((task) => task.dueDate > referenceDate).length

  const visibleTasks = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query)
    return tasks
      .filter((task) => task.status === view)
      .filter((task) => matterFilter === 'all' || task.matterId === matterFilter)
      .filter((task) => {
        const matter = matters.find((item) => item.id === task.matterId)
        return normalizedQuery.length === 0 || [task.title, task.kind, matter?.title, matter?.reference]
          .some((value) => value ? normalizeSearchText(value).includes(normalizedQuery) : false)
      })
      .sort(taskSort)
  }, [matterFilter, matters, query, tasks, view])

  const visibleAuditEvents = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query)
    return auditEvents
      .filter((event) => {
        if (normalizedQuery.length === 0) return true
        return [
          auditActionLabel(event),
          entityLabels[event.entityType],
          auditSubject(event, tasks, matters),
          ...auditDetailItems(event, tasks)
        ]
          .some((value) => normalizeSearchText(value).includes(normalizedQuery))
      })
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  }, [auditEvents, matters, query, tasks])

  const runTaskAction = async (taskId: string, action: () => Promise<void>): Promise<void> => {
    setBusyTaskId(taskId)
    setActionError(null)
    try {
      await action()
    } catch {
      setActionError('Não foi possível concluir a ação. Tente novamente.')
    } finally {
      setBusyTaskId(null)
    }
  }

  return (
    <div className="page activities-page">
      <PageHeader
        eyebrow="Ritmo do escritório"
        title="Atividades"
        description="Organize prazos, rotinas recorrentes e ações jurídicas com histórico verificável."
        actions={<button type="button" className="primary-button" onClick={onNewTask}><Plus size={17} /> Nova tarefa</button>}
      />

      <section className="activity-stat-strip reveal" aria-label="Resumo das atividades">
        <article className={overdueCount > 0 ? 'is-critical' : ''}>
          <span className="activity-stat__icon"><CircleAlert size={17} /></span>
          <div><small>Em atraso</small><strong>{overdueCount}</strong><span>pedem atenção imediata</span></div>
        </article>
        <article>
          <span className="activity-stat__icon"><Clock3 size={17} /></span>
          <div><small>Para hoje</small><strong>{todayCount}</strong><span>na agenda de Equipe Demo</span></div>
        </article>
        <article>
          <span className="activity-stat__icon"><CalendarClock size={17} /></span>
          <div><small>Próximas</small><strong>{upcomingCount}</strong><span>programadas adiante</span></div>
        </article>
        <article>
          <span className="activity-stat__icon"><CheckCircle2 size={17} /></span>
          <div><small>Concluídas</small><strong>{completedTasks.length}</strong><span>preservadas no histórico</span></div>
        </article>
      </section>

      <section className="panel activity-workspace reveal reveal--delay-1">
        <header className="data-toolbar activity-toolbar">
          <SegmentedControl
            label="Visualizar atividades"
            value={view}
            onChange={(nextView) => {
              setView(nextView)
              setMatterFilter('all')
              setActionError(null)
            }}
            options={[
              { value: 'pending', label: `Pendentes · ${pendingTasks.length}` },
              { value: 'completed', label: `Concluídas · ${completedTasks.length}` },
              { value: 'history', label: 'Histórico' }
            ]}
          />
          <div className="data-toolbar__actions activity-toolbar__actions">
            {view !== 'history' && (
              <label className="activity-matter-filter">
                <span className="sr-only">Filtrar por processo</span>
                <select value={matterFilter} onChange={(event) => setMatterFilter(event.target.value)}>
                  <option value="all">Todos os processos</option>
                  <option value="">Sem processo</option>
                  {matters.map((matter) => <option key={matter.id} value={matter.id}>{matter.reference}</option>)}
                </select>
              </label>
            )}
            <label className="inline-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">{view === 'history' ? 'Buscar no histórico' : 'Buscar tarefas'}</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={view === 'history' ? 'Buscar no histórico' : 'Título, tipo ou processo'}
              />
            </label>
          </div>
        </header>

        {actionError && <p className="inline-feedback text-danger" role="alert">{actionError}</p>}

        {view === 'history' ? (
          <div className="activity-history">
            <header className="activity-history__header">
              <span className="activity-history__seal"><History size={18} /></span>
              <div><h2>Histórico do escritório</h2><p>Registro cronológico somente para leitura. Ações críticas não são reescritas.</p></div>
              <strong>{visibleAuditEvents.length}</strong>
            </header>
            {visibleAuditEvents.length > 0 ? (
              <ol className="audit-timeline">
                {visibleAuditEvents.map((event) => {
                  const details = auditDetailItems(event, tasks)
                  return (
                    <li className={`audit-event is-${event.action}`} key={event.id}>
                      <span className="audit-event__marker" aria-hidden="true">
                        {event.action === 'completed' ? <Check size={15} /> : event.action === 'deleted' ? <Trash2 size={14} /> : <History size={14} />}
                      </span>
                      <div className="audit-event__body">
                        <div className="audit-event__heading">
                          <div><strong>{auditActionLabel(event)}</strong><StatusBadge>{entityLabels[event.entityType]}</StatusBadge></div>
                          <time dateTime={event.createdAt}>{formatAuditTimestamp(event.createdAt)}</time>
                        </div>
                        <p>{auditSubject(event, tasks, matters)}</p>
                        {details.length > 0 && (
                          <ul className="audit-event__details" aria-label="Detalhes do registro">
                            {details.map((detail) => <li key={detail}>{detail}</li>)}
                          </ul>
                        )}
                        <small>Equipe Demo · registro local</small>
                      </div>
                    </li>
                  )
                })}
              </ol>
            ) : <EmptyState title="Nenhum registro encontrado" description="Novas ações aparecerão aqui sem substituir o histórico anterior." />}
          </div>
        ) : visibleTasks.length > 0 ? (
          <div className="table-scroll activity-table-scroll">
            <table className="data-table activities-table">
              <thead><tr><th>Atividade</th><th>Prazo</th><th>Processo</th><th>Rotina</th><th>Prioridade</th><th className="activity-actions-column"><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>
                {visibleTasks.map((task) => {
                  const matter = matters.find((item) => item.id === task.matterId)
                  const isOverdue = task.status === 'pending' && task.dueDate < referenceDate
                  const busy = busyTaskId === task.id
                  return (
                    <tr className={isOverdue ? 'is-overdue' : ''} key={task.id}>
                      <td>
                        <div className="activity-title-cell">
                          <span className={`activity-title-cell__mark is-${taskTone(task.dueDate, task.status, referenceDate)}`} />
                          <div className="activity-title-cell__copy">
                            <strong>{task.title}</strong>
                            <small className="activity-title-cell__meta">{task.kind}{task.fatal ? ' · prazo fatal' : ''}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong className={isOverdue ? 'text-danger' : ''}>{formatRelativeDate(task.dueDate, referenceDate)}</strong>
                        <small>{formatDate(task.dueDate)}{task.dueTime ? ` · ${task.dueTime}` : ''}</small>
                      </td>
                      <td>{matter ? <><strong>{matter.reference}</strong><small>{matter.title}</small></> : <span className="activity-muted">Sem processo vinculado</span>}</td>
                      <td>{task.recurrence === 'none' ? <span className="activity-muted">Pontual</span> : <StatusBadge tone="accent"><Repeat2 size={12} /> {recurrenceLabels[task.recurrence]}</StatusBadge>}</td>
                      <td><StatusBadge tone={task.priority === 'urgent' ? 'danger' : task.priority === 'important' ? 'warning' : 'neutral'}>{priorityLabels[task.priority]}</StatusBadge></td>
                      <td className="activity-actions-column">
                        {task.status === 'pending' ? (
                          <div className="activity-row-actions">
                            <button type="button" className="activity-complete-button" disabled={busy} onClick={() => void runTaskAction(task.id, () => onCompleteTask(task))} aria-label={`Concluir tarefa ${task.title}`}><Check size={16} /></button>
                            <button type="button" className="icon-button" disabled={busy} onClick={() => onEditTask(task)} aria-label={`Editar tarefa ${task.title}`}><Pencil size={15} /></button>
                            <button type="button" className="icon-button activity-delete-button" disabled={busy} onClick={() => void runTaskAction(task.id, () => onDeleteTask(task.id))} aria-label={`Excluir tarefa ${task.title}`}><Trash2 size={15} /></button>
                          </div>
                        ) : <StatusBadge tone="success"><Check size={12} /> Concluída</StatusBadge>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title={view === 'pending' ? 'Nenhuma tarefa pendente' : 'Nenhuma tarefa concluída'}
            description={query || matterFilter !== 'all' ? 'Ajuste a busca ou o processo selecionado.' : view === 'pending' ? 'Crie a próxima atividade para organizar o trabalho.' : 'As tarefas finalizadas aparecerão aqui.'}
            action={view === 'pending' ? <button type="button" className="secondary-button" onClick={onNewTask}><Plus size={16} /> Criar tarefa</button> : undefined}
          />
        )}
      </section>
    </div>
  )
}
