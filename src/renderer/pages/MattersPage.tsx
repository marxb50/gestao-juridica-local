import { useMemo, useRef, useState } from 'react'
import { ArrowUpRight, CalendarClock, FilePlus2, Filter, Pencil, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import type { Contact, Matter, MatterInput, MatterStatus, User } from '../../shared/models'
import { formatDate, formatRelativeDate, normalizeSearchText } from '../lib/format'
import { parseCsv } from '../lib/export'
import { DetailDrawer } from '../components/DetailDrawer'
import { Avatar, EmptyState, PageHeader, SegmentedControl, StatusBadge } from '../components/Ui'

interface MattersPageProps {
  matters: Matter[]
  contacts: Contact[]
  users: User[]
  referenceDate: string
  onNewMatter: () => void
  onEditMatter: (matter: Matter) => void
  onDeleteMatter: (id: string) => Promise<void>
  onImportMatters: (inputs: MatterInput[]) => Promise<void>
}

type MatterFilter = 'all' | MatterStatus

const statusLabels: Record<MatterStatus, string> = {
  active: 'Ativo',
  closing: 'Encerramento',
  archived: 'Arquivado'
}

export function MattersPage({ matters, contacts, users, referenceDate, onNewMatter, onEditMatter, onDeleteMatter, onImportMatters }: MattersPageProps): React.JSX.Element {
  const [filter, setFilter] = useState<MatterFilter>('all')
  const [query, setQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [areaFilter, setAreaFilter] = useState('all')
  const [ownerFilter, setOwnerFilter] = useState('all')
  const [deadlineOnly, setDeadlineOnly] = useState(false)
  const [selectedMatter, setSelectedMatter] = useState<Matter | null>(null)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const importRef = useRef<HTMLInputElement>(null)

  const visibleMatters = useMemo(() => matters.filter((matter) => {
    const contact = contacts.find((item) => item.id === matter.clientId)
    const matchesFilter = filter === 'all' || matter.status === filter
    const matchesArea = areaFilter === 'all' || matter.area === areaFilter
    const matchesOwner = ownerFilter === 'all' || matter.ownerId === ownerFilter
    const matchesDeadline = !deadlineOnly || matter.nextDeadline !== null
    const normalizedQuery = normalizeSearchText(query)
    const matchesQuery = normalizedQuery.length === 0 || [matter.title, matter.reference, matter.cnj, contact?.name]
      .some((value) => value ? normalizeSearchText(value).includes(normalizedQuery) : false)
    return matchesFilter && matchesArea && matchesOwner && matchesDeadline && matchesQuery
  }), [areaFilter, contacts, deadlineOnly, filter, matters, ownerFilter, query])

  const importCsv = async (file: File): Promise<void> => {
    const rows = parseCsv(await file.text())
    const dataRows = rows[0]?.[0]?.toLocaleLowerCase('pt-BR').includes('cliente') ? rows.slice(1) : rows
    const inputs = dataRows.flatMap((row): MatterInput[] => {
      const client = contacts.find((item) => normalizeSearchText(item.name) === normalizeSearchText(row[0] ?? ''))
      const owner = users.find((item) => normalizeSearchText(item.name) === normalizeSearchText(row[4] ?? '')) ?? users[0]
      if (!client || !owner || (row[1] ?? '').trim().length < 3) return []
      return [{
        clientId: client.id,
        title: (row[1] ?? '').trim(),
        area: (row[2] ?? 'Cível').trim() || 'Cível',
        phase: (row[3] ?? 'Conhecimento').trim() || 'Conhecimento',
        ownerId: owner.id,
        cnj: (row[5] ?? '').trim(),
        nextDeadline: (row[6] ?? '').trim()
      }]
    })
    if (inputs.length === 0) {
      setImportMessage('Nenhuma linha válida. Use: Cliente;Assunto;Área;Fase;Responsável;Número CNJ;Próximo prazo.')
      return
    }
    try {
      await onImportMatters(inputs)
      setImportMessage(`${inputs.length} ${inputs.length === 1 ? 'processo importado' : 'processos importados'}.`)
    } catch {
      setImportMessage('A importação foi interrompida. Revise as linhas e tente novamente.')
    }
  }

  return (
    <div className="page matters-page">
      <PageHeader
        eyebrow="Carteira jurídica"
        title="Processos"
        description="Acompanhe a situação, a fase e o próximo prazo de cada caso."
        actions={(
          <>
            <button type="button" className="secondary-button" onClick={() => importRef.current?.click()}><FilePlus2 size={16} /> Importar</button>
            <input ref={importRef} className="sr-only" type="file" accept=".csv,text/csv" aria-label="Selecionar planilha CSV de processos" onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importCsv(file)
              event.target.value = ''
            }} />
            <button type="button" className="primary-button" onClick={onNewMatter}><FilePlus2 size={17} /> Novo processo</button>
          </>
        )}
      />

      <section className="matter-stat-strip reveal" aria-label="Situação da carteira">
        <div><small>Ativos</small><strong>{matters.filter((matter) => matter.status === 'active').length}</strong><i className="is-green" /></div>
        <div><small>Em encerramento</small><strong>{matters.filter((matter) => matter.status === 'closing').length}</strong><i className="is-amber" /></div>
        <div><small>Arquivados</small><strong>{matters.filter((matter) => matter.status === 'archived').length}</strong><i /></div>
        <div><small>Prazos nos próximos 7 dias</small><strong>{matters.filter((matter) => matter.nextDeadline && matter.nextDeadline >= referenceDate).length}</strong><CalendarClock size={17} /></div>
      </section>

      <section className="panel data-panel reveal reveal--delay-1">
        <header className="data-toolbar">
          <SegmentedControl
            label="Filtrar processos por situação"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'active', label: 'Ativos' },
              { value: 'closing', label: 'Encerramento' },
              { value: 'archived', label: 'Arquivados' }
            ]}
          />
          <div className="data-toolbar__actions">
            <label className="inline-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Buscar processos</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Número, cliente ou assunto" />
            </label>
            <button type="button" className={`icon-button${filtersOpen ? ' is-active' : ''}`} onClick={() => setFiltersOpen((value) => !value)} aria-label="Filtros avançados" aria-expanded={filtersOpen}><SlidersHorizontal size={17} /></button>
            <button type="button" className={`icon-button${deadlineOnly ? ' is-active' : ''}`} onClick={() => setDeadlineOnly((value) => !value)} aria-label={deadlineOnly ? 'Mostrar processos com e sem prazo' : 'Mostrar apenas processos com prazo'} aria-pressed={deadlineOnly}><Filter size={17} /></button>
          </div>
        </header>

        {filtersOpen && (
          <div className="filter-strip">
            <label><span>Área</span><select value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)}><option value="all">Todas as áreas</option>{[...new Set(matters.map((matter) => matter.area))].map((area) => <option key={area}>{area}</option>)}</select></label>
            <label><span>Responsável</span><select value={ownerFilter} onChange={(event) => setOwnerFilter(event.target.value)}><option value="all">Toda a equipe</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
            <button type="button" className="text-button" onClick={() => { setAreaFilter('all'); setOwnerFilter('all'); setDeadlineOnly(false) }}>Limpar filtros</button>
          </div>
        )}
        {importMessage && <p className="inline-feedback" role="status">{importMessage}</p>}

        {visibleMatters.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table matter-table">
              <thead><tr><th>Processo</th><th>Cliente</th><th>Fase atual</th><th>Próximo prazo</th><th>Responsável</th><th>Situação</th><th><span className="sr-only">Abrir</span></th></tr></thead>
              <tbody>
                {visibleMatters.map((matter) => {
                  const client = contacts.find((item) => item.id === matter.clientId)
                  const owner = users.find((user) => user.id === matter.ownerId)
                  const overdue = Boolean(matter.nextDeadline && matter.nextDeadline < referenceDate)
                  return (
                    <tr key={matter.id}>
                      <td><strong>{matter.title}</strong><small>{matter.reference}{matter.cnj ? ` · ${matter.cnj}` : ''}</small></td>
                      <td>{client?.name ?? 'Sem cliente vinculado'}</td>
                      <td><span className="phase-label">{matter.phase}</span><small>{matter.area}</small></td>
                      <td>{matter.nextDeadline ? <><strong className={overdue ? 'text-danger' : ''}>{formatRelativeDate(matter.nextDeadline, referenceDate)}</strong><small>{formatDate(matter.nextDeadline)}</small></> : <span>—</span>}</td>
                      <td>{owner ? <span className="person-cell"><Avatar name={owner.name} initials={owner.initials} color={owner.color} size="small" />{owner.name.split(' ')[0]}</span> : '—'}</td>
                      <td><StatusBadge tone={matter.status === 'active' ? 'success' : matter.status === 'closing' ? 'warning' : 'neutral'}>{statusLabels[matter.status]}</StatusBadge></td>
                      <td><button type="button" className="icon-button" onClick={() => setSelectedMatter(matter)} aria-label={`Abrir processo ${matter.title}`}><ArrowUpRight size={16} /></button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="Nenhum processo encontrado" description="Ajuste a busca ou os filtros para ver outros resultados." />}
      </section>
      <DetailDrawer open={selectedMatter !== null} eyebrow="Ficha processual" title={selectedMatter?.title ?? ''} description={selectedMatter?.reference} onClose={() => setSelectedMatter(null)}>
        {selectedMatter && (
          <>
            <section className="detail-section"><h3>Identificação</h3><div className="detail-list"><div><small>Número CNJ</small><span>{selectedMatter.cnj ?? 'Ainda não informado'}</span></div><div><small>Cliente</small><span>{contacts.find((item) => item.id === selectedMatter.clientId)?.name ?? 'Sem cliente vinculado'}</span></div><div><small>Área</small><span>{selectedMatter.area}</span></div><div><small>Fase</small><span>{selectedMatter.phase}</span></div></div></section>
            <section className="detail-section"><h3>Acompanhamento</h3><div className="detail-list"><div><small>Situação</small><strong>{statusLabels[selectedMatter.status]}</strong></div><div><small>Responsável</small><span>{users.find((item) => item.id === selectedMatter.ownerId)?.name ?? 'Não encontrado'}</span></div><div><small>Próximo prazo</small><span>{selectedMatter.nextDeadline ? formatDate(selectedMatter.nextDeadline) : 'Sem prazo cadastrado'}</span></div><div><small>Atualização</small><span>{formatRelativeDate(selectedMatter.updatedAt, referenceDate)}</span></div></div></section>
            <section className="detail-actions" aria-label="Ações do processo">
              <button type="button" className="secondary-button" onClick={() => { onEditMatter(selectedMatter); setSelectedMatter(null) }}><Pencil size={16} /> Editar</button>
              <button type="button" className="danger-button" onClick={() => { setSelectedMatter(null); void onDeleteMatter(selectedMatter.id) }}><Trash2 size={16} /> Excluir</button>
            </section>
          </>
        )}
      </DetailDrawer>
    </div>
  )
}
