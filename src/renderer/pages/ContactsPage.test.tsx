import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Contact, User } from '../../shared/models'
import { ContactsPage } from './ContactsPage'

const users: User[] = [
  { id: 'u1', name: 'Equipe Demo', initials: 'ED', role: 'manager', color: '#1f7064' }
]

const contacts: Contact[] = [
  {
    id: 'c1',
    name: 'João Ávila',
    kind: 'person',
    email: 'joao@example.test',
    phone: '',
    origin: 'Indicação',
    ownerId: 'u1',
    notes: '',
    tags: ['Ação cível'],
    activeMatters: 1,
    lastInteraction: '2026-08-08T10:00:00Z',
    createdAt: '2026-08-01T10:00:00Z'
  },
  {
    id: 'c2',
    name: 'Beatriz Ramos',
    kind: 'person',
    email: 'beatriz@example.test',
    phone: '',
    origin: 'Site',
    ownerId: 'u1',
    notes: '',
    tags: [],
    activeMatters: 0,
    lastInteraction: '2026-08-07T10:00:00Z',
    createdAt: '2026-08-02T10:00:00Z'
  }
]

describe('ContactsPage', () => {
  it('finds contacts and tags when the query omits diacritics', async () => {
    render(<ContactsPage contacts={contacts} users={users} referenceDate="2026-08-09" onNewContact={vi.fn()} onEditContact={vi.fn()} onDeleteContact={vi.fn().mockResolvedValue(undefined)} onExport={vi.fn()} />)

    const search = screen.getByRole('textbox', { name: 'Buscar contatos' })
    await userEvent.type(search, 'joao avila')
    expect(screen.getByText('João Ávila')).toBeInTheDocument()
    expect(screen.queryByText('Beatriz Ramos')).not.toBeInTheDocument()

    await userEvent.clear(search)
    await userEvent.type(search, 'acao civel')
    expect(screen.getByText('João Ávila')).toBeInTheDocument()
  })
})
