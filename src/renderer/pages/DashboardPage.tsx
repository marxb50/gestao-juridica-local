import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  CircleDollarSign,
  Clock3,
  Flame,
  Plus,
  TrendingUp
} from 'lucide-react'
import type { AppSnapshot, Task } from '../../shared/models'
import { formatCompactCurrency, formatDate, formatRelativeDate, percentage, taskTone } from '../lib/format'
import type { Area } from '../navigation'
import { Avatar, EmptyState, StatusBadge } from '../components/Ui'

interface DashboardPageProps {
  snapshot: AppSnapshot
  onCompleteTask: (task: Task) => Promise<void>
  onNavigate: (area: Area) => void
  onNewTask: () => void
}

export function DashboardPage({ snapshot, onCompleteTask, onNavigate, onNewTask }: DashboardPageProps): React.JSX.Element {
  const pendingTasks = snapshot.tasks
    .filter((task) => task.status === 'pending')
    .sort((left, right) => `${left.dueDate}${left.dueTime ?? ''}`.localeCompare(`${right.dueDate}${right.dueTime ?? ''}`))
  const urgentTasks = pendingTasks.filter((task) => task.priority === 'urgent' || task.fatal)
  const completedTasks = snapshot.tasks.filter((task) => task.status === 'completed').length
  const completion = percentage(completedTasks, snapshot.tasks.length)
  const upcomingEvents = snapshot.calendarEvents
    .filter((event) => event.date >= snapshot.meta.demoDate)
    .sort((left, right) => `${left.date}${left.startTime}`.localeCompare(`${right.date}${right.startTime}`))
    .slice(0, 3)

  return (
    <div className="page dashboard-page">
      <header className="dashboard-hero reveal">
        <div>
          <span className="eyebrow">{formatDate(snapshot.meta.demoDate, { weekday: 'long', day: '2-digit', month: 'long' })}</span>
          <h1>Bom dia, Equipe Demo.</h1>
          <p>
            {urgentTasks.length > 0
              ? `Há ${urgentTasks.length} ${urgentTasks.length === 1 ? 'ponto crítico' : 'pontos críticos'} pedindo atenção hoje.`
              : 'A operação está em dia. Bom trabalho.'}
          </p>
        </div>
        <div className="dashboard-hero__actions">
          <button type="button" className="secondary-button" onClick={() => onNavigate('calendar')}>
            <CalendarClock size={17} aria-hidden="true" /> Ver agenda
          </button>
          <button type="button" className="primary-button" onClick={onNewTask}>
            <Plus size={17} aria-hidden="true" /> Nova atividade
          </button>
        </div>
      </header>

      <section className="metric-grid reveal reveal--delay-1" aria-label="Resumo do escritório">
        <article className="metric-card metric-card--ink">
          <span className="metric-card__icon"><Clock3 size={18} /></span>
          <div><small>Tarefas de hoje</small><strong>{snapshot.metrics.tasksToday}</strong></div>
          <span className="metric-card__foot">{snapshot.metrics.overdueTasks} em atraso</span>
        </article>
        <article className="metric-card">
          <span className="metric-card__icon"><BriefcaseBusiness size={18} /></span>
          <div><small>Processos ativos</small><strong>{snapshot.metrics.activeMatters}</strong></div>
          <span className="metric-card__foot">carteira atual</span>
        </article>
        <article className="metric-card">
          <span className="metric-card__icon metric-card__icon--amber"><CircleDollarSign size={18} /></span>
          <div><small>A receber</small><strong>{formatCompactCurrency(snapshot.metrics.receivableCents)}</strong></div>
          <span className="metric-card__foot">lançamentos previstos</span>
        </article>
        <article className="metric-card">
          <span className="metric-card__icon"><TrendingUp size={18} /></span>
          <div><small>Pipeline comercial</small><strong>{formatCompactCurrency(snapshot.metrics.opportunityValueCents)}</strong></div>
          <span className="metric-card__foot">{snapshot.opportunities.length} oportunidades</span>
        </article>
      </section>

      <div className="dashboard-layout reveal reveal--delay-2">
        <section className="panel tasks-panel">
          <header className="panel__header">
            <div><span className="eyebrow">Prioridades</span><h2>Sua pauta de hoje</h2></div>
            <button type="button" className="text-button" onClick={() => onNavigate('activities')}>Todas as atividades <ArrowRight size={15} /></button>
          </header>

          <div className="task-list">
            {pendingTasks.slice(0, 5).map((task) => {
              const owner = snapshot.users.find((user) => user.id === task.ownerId)
              const matter = snapshot.matters.find((item) => item.id === task.matterId)
              const tone = taskTone(task.dueDate, task.status, snapshot.meta.demoDate)
              return (
                <article className="task-row" key={task.id}>
                  <button
                    type="button"
                    className="task-check"
                    onClick={() => void onCompleteTask(task)}
                    aria-label={`Concluir ${task.title}`}
                  >
                    <Check size={15} aria-hidden="true" />
                  </button>
                  <div className="task-row__body">
                    <div className="task-row__title">
                      <strong>{task.title}</strong>
                      {task.fatal && <StatusBadge tone="danger">Prazo fatal</StatusBadge>}
                    </div>
                    <span>{matter?.reference ?? task.kind} · {matter?.title ?? 'Rotina interna'}</span>
                  </div>
                  <div className="task-row__when">
                    <StatusBadge tone={tone}>{formatRelativeDate(task.dueDate, snapshot.meta.demoDate)}</StatusBadge>
                    <small>{task.dueTime ?? 'Dia inteiro'}</small>
                  </div>
                  {owner && <Avatar name={owner.name} initials={owner.initials} color={owner.color} size="small" />}
                </article>
              )
            })}
            {pendingTasks.length === 0 && (
              <EmptyState title="Pauta concluída" description="Nenhuma tarefa pendente. Aproveite o ritmo." />
            )}
          </div>

          <footer className="progress-footer">
            <div className="progress-footer__label">
              <span><Flame size={16} aria-hidden="true" /> Seu ritmo</span>
              <strong>{completion}% concluído</strong>
            </div>
            <div className="progress-track"><i style={{ width: `${completion}%` }} /></div>
          </footer>
        </section>

        <aside className="dashboard-rail">
          <section className="panel schedule-card">
            <header className="panel__header panel__header--compact">
              <div><span className="eyebrow">Próximos</span><h2>Compromissos</h2></div>
              <span className="date-stamp"><strong>{snapshot.meta.demoDate.slice(8)}</strong>{formatDate(snapshot.meta.demoDate, { month: 'short' })}</span>
            </header>
            <div className="schedule-list">
              {upcomingEvents.map((event) => (
                <article key={event.id} className={`schedule-item schedule-item--${event.type}`}>
                  <time>{event.startTime}</time>
                  <div><strong>{event.title}</strong><small>{formatRelativeDate(event.date, snapshot.meta.demoDate)}</small></div>
                </article>
              ))}
              {upcomingEvents.length === 0 && <EmptyState title="Agenda livre" description="Sem compromissos futuros registrados." />}
            </div>
          </section>

          <section className="insight-card">
            <span className="insight-card__orb"><TrendingUp size={20} /></span>
            <div>
              <small>Resultado do mês</small>
              <strong>{formatCompactCurrency(snapshot.metrics.monthResultCents)}</strong>
              <p>Receitas menos despesas registradas.</p>
            </div>
            <button type="button" className="round-button" onClick={() => onNavigate('finance')} aria-label="Abrir financeiro">
              <ArrowRight size={17} />
            </button>
          </section>
        </aside>
      </div>
    </div>
  )
}
