import { useState } from 'react'
import { ArrowRight, CalendarClock, CircleDollarSign, Filter, GripVertical, Plus, UsersRound } from 'lucide-react'
import type { Opportunity, OpportunityStage, User } from '../../shared/models'
import { formatCompactCurrency, formatRelativeDate } from '../lib/format'
import { Avatar, EmptyState, PageHeader, StatusBadge } from '../components/Ui'

interface CrmPageProps {
  opportunities: Opportunity[]
  users: User[]
  referenceDate: string
  onMove: (opportunity: Opportunity, stage: OpportunityStage) => Promise<void>
  onNewContact: () => void
}

const stages: Array<{ id: OpportunityStage; label: string; index: string }> = [
  { id: 'inbox', label: 'Novos contatos', index: '01' },
  { id: 'diagnosis', label: 'Diagnóstico', index: '02' },
  { id: 'proposal', label: 'Proposta', index: '03' },
  { id: 'closing', label: 'Fechamento', index: '04' }
]

export function CrmPage({ opportunities, users, referenceDate, onMove, onNewContact }: CrmPageProps): React.JSX.Element {
  const [movingId, setMovingId] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [areaFilter, setAreaFilter] = useState('all')
  const [ownerFilter, setOwnerFilter] = useState('all')
  const [staleOnly, setStaleOnly] = useState(false)
  const visibleOpportunities = opportunities.filter((opportunity) =>
    (areaFilter === 'all' || opportunity.area === areaFilter) &&
    (ownerFilter === 'all' || opportunity.ownerId === ownerFilter) &&
    (!staleOnly || opportunity.staleDays >= 5)
  )
  const pipelineValue = opportunities.reduce((total, opportunity) => total + opportunity.valueCents, 0)
  const closingValue = opportunities
    .filter((opportunity) => opportunity.stage === 'closing')
    .reduce((total, opportunity) => total + opportunity.valueCents, 0)

  const move = async (opportunity: Opportunity, stage: OpportunityStage): Promise<void> => {
    if (stage === opportunity.stage) return
    setMovingId(opportunity.id)
    try {
      await onMove(opportunity, stage)
    } finally {
      setMovingId(null)
    }
  }

  return (
    <div className="page crm-page">
      <PageHeader
        eyebrow="Relacionamento e vendas"
        title="CRM"
        description="Conduza cada novo atendimento com contexto, cadência e clareza."
        actions={(
          <>
            <button type="button" className="secondary-button" onClick={() => setFiltersOpen((value) => !value)} aria-expanded={filtersOpen}><Filter size={16} /> Filtrar</button>
            <button type="button" className="primary-button" onClick={onNewContact}><Plus size={17} /> Novo contato</button>
          </>
        )}
      />

      <section className="crm-summary reveal" aria-label="Resumo do funil">
        <div><span className="crm-summary__icon"><UsersRound size={18} /></span><small>Oportunidades</small><strong>{opportunities.length}</strong></div>
        <div><span className="crm-summary__icon"><CircleDollarSign size={18} /></span><small>Valor em negociação</small><strong>{formatCompactCurrency(pipelineValue)}</strong></div>
        <div><span className="crm-summary__icon crm-summary__icon--amber"><CalendarClock size={18} /></span><small>Em fechamento</small><strong>{formatCompactCurrency(closingValue)}</strong></div>
        <p><i /> Atualizado com dados locais</p>
      </section>

      {filtersOpen && (
        <section className="panel filter-strip crm-filter-strip" aria-label="Filtros do CRM">
          <label><span>Área</span><select value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)}><option value="all">Todas as áreas</option>{[...new Set(opportunities.map((item) => item.area))].map((area) => <option key={area}>{area}</option>)}</select></label>
          <label><span>Responsável</span><select value={ownerFilter} onChange={(event) => setOwnerFilter(event.target.value)}><option value="all">Toda a equipe</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
          <label className="check-filter"><input type="checkbox" checked={staleOnly} onChange={(event) => setStaleOnly(event.target.checked)} /><span>Somente sem contato há 5+ dias</span></label>
          <button type="button" className="text-button" onClick={() => { setAreaFilter('all'); setOwnerFilter('all'); setStaleOnly(false) }}>Limpar</button>
        </section>
      )}

      <section className="kanban-board reveal reveal--delay-1" aria-label="Funil de oportunidades">
        <h2 className="sr-only">Funil de oportunidades</h2>
        {stages.map((stage) => {
          const stageItems = visibleOpportunities.filter((opportunity) => opportunity.stage === stage.id)
          const value = stageItems.reduce((total, opportunity) => total + opportunity.valueCents, 0)
          return (
            <div className="kanban-column" key={stage.id}>
              <header className="kanban-column__header">
                <div><span>{stage.index}</span><strong>{stage.label}</strong><i>{stageItems.length}</i></div>
                <small>{formatCompactCurrency(value)}</small>
              </header>
              <div className="kanban-column__body">
                {stageItems.map((opportunity) => {
                  const owner = users.find((user) => user.id === opportunity.ownerId)
                  return (
                    <article className={`opportunity-card${movingId === opportunity.id ? ' is-moving' : ''}`} key={opportunity.id}>
                      <div className="opportunity-card__handle"><GripVertical size={15} aria-hidden="true" /><span>{opportunity.area}</span></div>
                      <h3>{opportunity.clientName}</h3>
                      <strong className="opportunity-card__value">{formatCompactCurrency(opportunity.valueCents)}</strong>
                      <div className="opportunity-card__meta">
                        {opportunity.staleDays >= 5
                          ? <StatusBadge tone="warning">{opportunity.staleDays} dias sem contato</StatusBadge>
                          : <small>{formatRelativeDate(opportunity.lastInteraction, referenceDate)}</small>}
                        {owner && <Avatar name={owner.name} initials={owner.initials} color={owner.color} size="small" />}
                      </div>
                      <label className="stage-select">
                        <span className="sr-only">Mover {opportunity.clientName} para</span>
                        <select
                          value={opportunity.stage}
                          disabled={movingId === opportunity.id}
                          onChange={(event) => void move(opportunity, event.target.value as OpportunityStage)}
                        >
                          {stages.map((option) => <option value={option.id} key={option.id}>{option.label}</option>)}
                        </select>
                        <ArrowRight size={14} aria-hidden="true" />
                      </label>
                    </article>
                  )
                })}
                {stageItems.length === 0 && (
                  <EmptyState title="Etapa vazia" description="Mova uma oportunidade para cá." />
                )}
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}
