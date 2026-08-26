import { useMemo, useState } from 'react'
import { CalendarPlus, ChevronLeft, ChevronRight, Clock3, Filter, MapPin, Pencil, Trash2 } from 'lucide-react'
import type { CalendarEvent, User } from '../../shared/models'
import { formatDate } from '../lib/format'
import { DetailDrawer } from '../components/DetailDrawer'
import { Avatar, PageHeader, SegmentedControl } from '../components/Ui'

interface CalendarPageProps {
  events: CalendarEvent[]
  users: User[]
  referenceDate: string
  onNewEvent: (date?: string | null) => void
  onEditEvent: (event: CalendarEvent) => void
  onDeleteEvent: (id: string) => Promise<void>
}

type CalendarView = 'week' | 'month'

interface DayInfo {
  iso: string
  weekday: string
  day: string
  month: string
  inCurrentPeriod: boolean
}

function toCivilDate(date: Date): string {
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function buildWeek(referenceDate: string, offset: number): DayInfo[] {
  const [year, month, day] = referenceDate.split('-').map(Number)
  const reference = new Date(year, month - 1, day)
  const mondayOffset = reference.getDay() === 0 ? -6 : 1 - reference.getDay()
  reference.setDate(reference.getDate() + mondayOffset + offset * 7)
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(reference)
    date.setDate(reference.getDate() + index)
    return {
      iso: toCivilDate(date),
      weekday: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(date).replace('.', ''),
      day: new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(date),
      month: new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', ''),
      inCurrentPeriod: true
    }
  })
}

function monthAtOffset(referenceDate: string, offset: number): Date {
  const [year, month] = referenceDate.split('-').map(Number)
  return new Date(year, month - 1 + offset, 1)
}

function buildMonth(referenceDate: string, offset: number): DayInfo[] {
  const targetMonth = monthAtOffset(referenceDate, offset)
  const firstWeekday = targetMonth.getDay() === 0 ? 6 : targetMonth.getDay() - 1
  const start = new Date(targetMonth)
  start.setDate(1 - firstWeekday)
  const last = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0)
  const cellCount = Math.ceil((firstWeekday + last.getDate()) / 7) * 7

  return Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return {
      iso: toCivilDate(date),
      weekday: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(date).replace('.', ''),
      day: new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(date),
      month: new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', ''),
      inCurrentPeriod: date.getMonth() === targetMonth.getMonth()
    }
  })
}

const eventLabels = {
  commitment: 'Compromisso',
  deadline: 'Prazo',
  task: 'Tarefa'
}

export function CalendarPage({ events, users, referenceDate, onNewEvent, onEditEvent, onDeleteEvent }: CalendarPageProps): React.JSX.Element {
  const [view, setView] = useState<CalendarView>('week')
  const [periodOffset, setPeriodOffset] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [ownerFilter, setOwnerFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState<'all' | CalendarEvent['type']>('all')
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const days = useMemo(
    () => view === 'month' ? buildMonth(referenceDate, periodOffset) : buildWeek(referenceDate, periodOffset),
    [periodOffset, referenceDate, view]
  )
  const monthReference = monthAtOffset(referenceDate, periodOffset)
  const rangeLabel = view === 'month'
    ? new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(monthReference)
    : `${formatDate(days[0].iso, { day: '2-digit', month: 'long' })} — ${formatDate(days[6].iso, { day: '2-digit', month: 'long', year: 'numeric' })}`

  const changeView = (nextView: CalendarView): void => {
    setView(nextView)
    setPeriodOffset(0)
  }

  return (
    <div className="page calendar-page">
      <PageHeader
        eyebrow="Prazos e compromissos"
        title="Agenda"
        description="Uma visão única da rotina da equipe e dos prazos processuais."
        actions={(
          <>
            <button type="button" className="secondary-button" onClick={() => setFiltersOpen((value) => !value)} aria-expanded={filtersOpen}><Filter size={16} /> Filtros</button>
            <button type="button" className="primary-button" onClick={() => onNewEvent(null)}><CalendarPlus size={17} /> Novo compromisso</button>
          </>
        )}
      />

      {filtersOpen && (
        <section className="panel filter-strip calendar-filter-strip" aria-label="Filtros da agenda">
          <label><span>Responsável</span><select value={ownerFilter} onChange={(event) => setOwnerFilter(event.target.value)}><option value="all">Toda a equipe</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
          <label><span>Tipo</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as typeof typeFilter)}><option value="all">Todos os tipos</option><option value="commitment">Compromissos</option><option value="deadline">Prazos</option><option value="task">Tarefas</option></select></label>
          <button type="button" className="text-button" onClick={() => { setOwnerFilter('all'); setTypeFilter('all') }}>Limpar filtros</button>
        </section>
      )}

      <section className="panel calendar-shell reveal">
        <header className="calendar-toolbar">
          <div className="calendar-toolbar__period">
            <button type="button" className="secondary-button secondary-button--small" onClick={() => setPeriodOffset(0)}>Hoje</button>
            <button type="button" className="icon-button" onClick={() => setPeriodOffset((value) => value - 1)} aria-label={view === 'month' ? 'Mês anterior' : 'Semana anterior'}><ChevronLeft size={18} /></button>
            <button type="button" className="icon-button" onClick={() => setPeriodOffset((value) => value + 1)} aria-label={view === 'month' ? 'Próximo mês' : 'Próxima semana'}><ChevronRight size={18} /></button>
            <strong>{rangeLabel}</strong>
          </div>
          <SegmentedControl label="Visualização da agenda" value={view} onChange={changeView} options={[{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }]} />
        </header>

        <div className={`week-calendar${view === 'month' ? ' week-calendar--month-density' : ''}`}>
          {days.map((day) => {
            const dayEvents = events
              .filter((event) => event.date === day.iso && (ownerFilter === 'all' || event.ownerId === ownerFilter) && (typeFilter === 'all' || event.type === typeFilter))
              .sort((left, right) => left.startTime.localeCompare(right.startTime))
            return (
              <section className={`calendar-day${day.iso === referenceDate ? ' is-today' : ''}${day.inCurrentPeriod ? '' : ' is-outside'}`} key={day.iso} aria-label={`${day.weekday}, ${day.day} de ${day.month}`}>
                <header><span>{day.weekday}</span><strong>{day.day}</strong><small>{day.month}</small></header>
                <div className="calendar-day__events">
                  {dayEvents.map((event) => {
                    const owner = users.find((user) => user.id === event.ownerId)
                    return (
                      <article className={`calendar-event calendar-event--${event.type}`} key={event.id} role="button" tabIndex={0} aria-label={`Abrir compromisso ${event.title}`} onClick={() => setSelectedEvent(event)} onKeyDown={(keyboardEvent) => { if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') { keyboardEvent.preventDefault(); setSelectedEvent(event) } }}>
                        <span className="calendar-event__kind">{eventLabels[event.type]}</span>
                        <strong>{event.title}</strong>
                        <small><Clock3 size={12} />{event.startTime}–{event.endTime}</small>
                        <footer>{owner && <Avatar name={owner.name} initials={owner.initials} color={owner.color} size="small" />}<MapPin size={13} aria-hidden="true" /></footer>
                      </article>
                    )
                  })}
                  {dayEvents.length === 0 && <button type="button" className="calendar-day__empty" onClick={() => onNewEvent(day.iso)} aria-label={`Adicionar compromisso em ${day.iso}`}>+</button>}
                </div>
              </section>
            )
          })}
        </div>

        <footer className="calendar-legend">
          <span><i className="is-commitment" />Compromisso</span>
          <span><i className="is-deadline" />Prazo</span>
          <span><i className="is-task" />Tarefa</span>
        </footer>
      </section>

      <DetailDrawer open={selectedEvent !== null} eyebrow="Agenda da equipe" title={selectedEvent?.title ?? ''} description={selectedEvent ? `${formatDate(selectedEvent.date)} · ${selectedEvent.startTime}–${selectedEvent.endTime}` : undefined} onClose={() => setSelectedEvent(null)}>
        {selectedEvent && (
          <>
            <section className="detail-section"><h3>Detalhes</h3><div className="detail-list"><div><small>Tipo</small><span>{eventLabels[selectedEvent.type]}</span></div><div><small>Responsável</small><span>{users.find((user) => user.id === selectedEvent.ownerId)?.name ?? 'Não encontrado'}</span></div><div><small>Processo</small><span>{selectedEvent.matterId ?? 'Sem vínculo processual'}</span></div><div><small>Situação</small><span>{selectedEvent.status === 'completed' ? 'Concluído' : 'Pendente'}</span></div></div></section>
            <section className="detail-actions" aria-label="Ações do compromisso">
              <button type="button" className="secondary-button" onClick={() => { onEditEvent(selectedEvent); setSelectedEvent(null) }}><Pencil size={16} /> Editar</button>
              <button type="button" className="danger-button" onClick={() => { setSelectedEvent(null); void onDeleteEvent(selectedEvent.id) }}><Trash2 size={16} /> Excluir</button>
            </section>
          </>
        )}
      </DetailDrawer>
    </div>
  )
}
