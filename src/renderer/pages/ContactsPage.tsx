import { useMemo, useState } from 'react'
import { ArrowUpRight, Building2, ContactRound, Download, Mail, Pencil, Phone, Plus, Search, Tags, Trash2 } from 'lucide-react'
import type { Contact, User } from '../../shared/models'
import { formatRelativeDate, normalizeSearchText } from '../lib/format'
import { DetailDrawer } from '../components/DetailDrawer'
import { Avatar, EmptyState, PageHeader, StatusBadge } from '../components/Ui'

interface ContactsPageProps {
  contacts: Contact[]
  users: User[]
  referenceDate: string
  onNewContact: () => void
  onEditContact: (contact: Contact) => void
  onDeleteContact: (id: string) => Promise<void>
  onExport: () => void
}

export function ContactsPage({ contacts, users, referenceDate, onNewContact, onEditContact, onDeleteContact, onExport }: ContactsPageProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const visibleContacts = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query)
    if (!normalizedQuery) return contacts
    return contacts.filter((contact) => [contact.name, contact.email, contact.phone, contact.origin, ...contact.tags]
      .some((value) => normalizeSearchText(value).includes(normalizedQuery)))
  }, [contacts, query])

  return (
    <div className="page contacts-page">
      <PageHeader
        eyebrow="Base de relacionamento"
        title="Contatos"
        description="Pessoas e empresas com histórico preservado em um só lugar."
        actions={(
          <>
            <button type="button" className="secondary-button" onClick={onExport}><Download size={16} /> Exportar</button>
            <button type="button" className="primary-button" onClick={onNewContact}><Plus size={17} /> Novo contato</button>
          </>
        )}
      />

      <section className="contact-overview reveal">
        <div className="contact-overview__metric"><ContactRound size={20} /><span><strong>{contacts.filter((contact) => contact.kind === 'person').length}</strong><small>Pessoas</small></span></div>
        <div className="contact-overview__metric"><Building2 size={20} /><span><strong>{contacts.filter((contact) => contact.kind === 'company').length}</strong><small>Empresas</small></span></div>
        <div className="contact-overview__metric"><Tags size={20} /><span><strong>{new Set(contacts.flatMap((contact) => contact.tags)).size}</strong><small>Marcadores ativos</small></span></div>
        <label className="contact-search"><Search size={18} /><span className="sr-only">Buscar contatos</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar nome, telefone ou marcador…" /></label>
      </section>

      {visibleContacts.length > 0 ? (
        <section className="contact-grid reveal reveal--delay-1" aria-label="Lista de contatos">
          {visibleContacts.map((contact) => {
            const owner = users.find((user) => user.id === contact.ownerId)
            return (
              <article className="contact-card" key={contact.id}>
                <header>
                  <span className={`contact-card__avatar contact-card__avatar--${contact.kind}`}>
                    {contact.kind === 'person' ? <ContactRound size={21} /> : <Building2 size={21} />}
                  </span>
                  <button type="button" className="icon-button" onClick={() => setSelectedContact(contact)} aria-label={`Abrir contato ${contact.name}`}><ArrowUpRight size={16} /></button>
                </header>
                <div className="contact-card__identity">
                  <small>{contact.kind === 'person' ? 'Pessoa' : 'Empresa'} · {contact.origin}</small>
                  <h2>{contact.name}</h2>
                  <span>{contact.activeMatters} {contact.activeMatters === 1 ? 'processo ativo' : 'processos ativos'}</span>
                </div>
                <div className="contact-card__details">
                  <span><Mail size={14} />{contact.email || 'Sem e-mail'}</span>
                  <span><Phone size={14} />{contact.phone || 'Sem telefone'}</span>
                </div>
                <div className="contact-card__tags">
                  {contact.tags.slice(0, 2).map((tag) => <StatusBadge key={tag}>{tag}</StatusBadge>)}
                  {contact.tags.length === 0 && <StatusBadge>Sem marcador</StatusBadge>}
                </div>
                <footer>
                  <span>{owner && <Avatar name={owner.name} initials={owner.initials} color={owner.color} size="small" />}<small>Responsável: {owner?.name.split(' ')[0] ?? '—'}</small></span>
                  <small>Contato {formatRelativeDate(contact.lastInteraction, referenceDate).toLocaleLowerCase('pt-BR')}</small>
                </footer>
              </article>
            )
          })}
        </section>
      ) : (
        <section className="panel"><EmptyState title="Nenhum contato encontrado" description="Tente outro termo ou cadastre um novo contato." action={<button type="button" className="primary-button" onClick={onNewContact}><Plus size={16} /> Novo contato</button>} /></section>
      )}
      <DetailDrawer
        open={selectedContact !== null}
        eyebrow="Ficha do contato"
        title={selectedContact?.name ?? ''}
        description={selectedContact ? `${selectedContact.kind === 'person' ? 'Pessoa' : 'Empresa'} · ${selectedContact.origin}` : undefined}
        onClose={() => setSelectedContact(null)}
      >
        {selectedContact && (
          <>
            <section className="detail-section"><h3>Relacionamento</h3><div className="detail-list"><div><small>E-mail</small><span>{selectedContact.email || 'Não informado'}</span></div><div><small>Telefone</small><span>{selectedContact.phone || 'Não informado'}</span></div><div><small>Processos ativos</small><strong>{selectedContact.activeMatters}</strong></div><div><small>Responsável</small><span>{users.find((user) => user.id === selectedContact.ownerId)?.name ?? 'Não encontrado'}</span></div></div></section>
            <section className="detail-section"><h3>Marcadores</h3><div className="contact-card__tags">{selectedContact.tags.map((tag) => <StatusBadge key={tag}>{tag}</StatusBadge>)}</div></section>
            <section className="detail-section"><h3>Observações</h3><p className="detail-notes">{selectedContact.notes || 'Nenhuma observação registrada.'}</p></section>
            <section className="detail-actions" aria-label="Ações do contato">
              <button type="button" className="secondary-button" onClick={() => { onEditContact(selectedContact); setSelectedContact(null) }}><Pencil size={16} /> Editar</button>
              <button type="button" className="danger-button" onClick={() => { setSelectedContact(null); void onDeleteContact(selectedContact.id) }}><Trash2 size={16} /> Excluir</button>
            </section>
          </>
        )}
      </DetailDrawer>
    </div>
  )
}
