import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppSnapshot, Contact, DesktopBridge } from '../shared/models'
import { App, getWeekEnd } from './App'

const snapshot: AppSnapshot = {
  meta: {
    officeName: 'Almeida & Ramos',
    environment: 'demo',
    demoDate: '2026-08-09',
    appVersion: '0.1.0'
  },
  users: [
    { id: 'u1', name: 'Equipe Demo', initials: 'ED', role: 'manager', color: '#1f7064' }
  ],
  contacts: [
    {
      id: 'c1',
      name: 'Ana Martins',
      kind: 'person',
      email: 'ana@example.test',
      phone: '(11) 99999-0000',
      origin: 'Indicação',
      ownerId: 'u1',
      notes: '',
      tags: ['Prioritário'],
      activeMatters: 1,
      lastInteraction: '2026-08-08T10:00:00Z',
      createdAt: '2026-08-01T10:00:00Z'
    }
  ],
  matters: [
    {
      id: 'm1',
      reference: '2026-001',
      cnj: null,
      clientId: 'c1',
      title: 'Revisão contratual',
      area: 'Cível',
      phase: 'Conhecimento',
      ownerId: 'u1',
      nextDeadline: '2026-08-10',
      status: 'active',
      updatedAt: '2026-08-08T10:00:00Z'
    }
  ],
  tasks: [
    {
      id: 't1',
      title: 'Revisar manifestação',
      matterId: 'm1',
      ownerId: 'u1',
      dueDate: '2026-08-09',
      dueTime: '14:00',
      kind: 'Prazo',
      status: 'pending',
      fatal: true,
      priority: 'urgent',
      recurrence: 'none',
      seriesId: null,
      completedAt: null
    }
  ],
  auditEvents: [],
  opportunities: [
    {
      id: 'o1',
      clientName: 'Carlos Lima',
      area: 'Trabalhista',
      valueCents: 800000,
      stage: 'inbox',
      ownerId: 'u1',
      lastInteraction: '2026-08-07T10:00:00Z',
      staleDays: 2
    }
  ],
  calendarEvents: [],
  transactions: [],
  metrics: {
    tasksToday: 1,
    overdueTasks: 0,
    weekCommitments: 3,
    receivableCents: 800000,
    opportunityValueCents: 800000,
    monthIncomeCents: 1200000,
    monthExpenseCents: 350000,
    monthResultCents: 850000,
    activeMatters: 1
  }
}

function createBridge(): DesktopBridge {
  const created: Contact = { ...snapshot.contacts[0], id: 'c2', name: 'Beatriz Souza' }
  let currentSnapshot: AppSnapshot = {
    ...snapshot,
    tasks: snapshot.tasks.map((task) => ({ ...task })),
    auditEvents: [...snapshot.auditEvents]
  }
  return {
    getSnapshot: vi.fn().mockImplementation(async () => currentSnapshot),
    createContact: vi.fn().mockResolvedValue(created),
    updateContact: vi.fn().mockResolvedValue(created),
    deleteContact: vi.fn().mockResolvedValue(undefined),
    createMatter: vi.fn().mockResolvedValue({
      ...snapshot.matters[0],
      id: 'm2',
      reference: '2026-002',
      title: 'Ação de cobrança'
    }),
    updateMatter: vi.fn().mockResolvedValue(snapshot.matters[0]),
    deleteMatter: vi.fn().mockResolvedValue(undefined),
    createCalendarEvent: vi.fn().mockImplementation(async (input) => ({
      ...input,
      id: 'e1',
      status: 'pending',
      matterId: input.matterId || null
    })),
    updateCalendarEvent: vi.fn().mockResolvedValue(snapshot.calendarEvents[0]),
    deleteCalendarEvent: vi.fn().mockResolvedValue(undefined),
    createFinancialTransaction: vi.fn().mockImplementation(async (input) => ({
      ...input,
      id: 'f1',
      matterId: input.matterId || null
    })),
    updateFinancialTransaction: vi.fn().mockResolvedValue(snapshot.transactions[0]),
    deleteFinancialTransaction: vi.fn().mockResolvedValue(undefined),
    createTask: vi.fn().mockImplementation(async (input) => {
      const task = {
        ...input,
        id: 't2',
        matterId: input.matterId || null,
        status: 'pending' as const,
        seriesId: input.recurrence === 'none' ? null : 't2',
        completedAt: null
      }
      currentSnapshot = { ...currentSnapshot, tasks: [task, ...currentSnapshot.tasks] }
      return task
    }),
    updateTask: vi.fn().mockImplementation(async (id, input) => {
      const previous = currentSnapshot.tasks.find((task) => task.id === id)
      if (!previous) throw new Error('Tarefa não encontrada.')
      const task = {
        ...previous,
        ...input,
        matterId: input.matterId || null,
        seriesId: input.recurrence === 'none' ? null : previous.seriesId ?? id
      }
      currentSnapshot = {
        ...currentSnapshot,
        tasks: currentSnapshot.tasks.map((item) => item.id === id ? task : item)
      }
      return task
    }),
    deleteTask: vi.fn().mockImplementation(async (id) => {
      currentSnapshot = {
        ...currentSnapshot,
        tasks: currentSnapshot.tasks.filter((task) => task.id !== id)
      }
    }),
    moveOpportunity: vi.fn().mockResolvedValue({ ...snapshot.opportunities[0], stage: 'diagnosis' }),
    completeTask: vi.fn().mockImplementation(async (id) => {
      const previous = currentSnapshot.tasks.find((task) => task.id === id)
      if (!previous) throw new Error('Tarefa não encontrada.')
      const completed = { ...previous, status: 'completed' as const, completedAt: '2026-08-09T12:00:00Z' }
      currentSnapshot = {
        ...currentSnapshot,
        tasks: currentSnapshot.tasks.map((task) => task.id === id ? completed : task),
        auditEvents: [{
          id: 'a1',
          entityType: 'task',
          entityId: id,
          action: 'completed',
          actorId: 'u1',
          payload: { title: completed.title },
          createdAt: completed.completedAt
        }, ...currentSnapshot.auditEvents]
      }
      return completed
    }),
    search: vi.fn().mockResolvedValue([
      { id: 'c1', type: 'contact', title: 'Ana Martins', subtitle: 'Contato' }
    ]),
    saveExport: vi.fn().mockResolvedValue({ status: 'saved', filePath: 'contatos.csv' }),
    saveDataBackup: vi.fn().mockResolvedValue({ status: 'saved', filePath: 'legaldesk-dados.jurislocal' }),
    restoreDataBackup: vi.fn().mockImplementation(async () => ({ status: 'restored', snapshot: currentSnapshot })),
    resetAllData: vi.fn().mockImplementation(async () => ({
      ...currentSnapshot,
      contacts: [],
      matters: [],
      tasks: [],
      auditEvents: [],
      opportunities: [],
      calendarEvents: [],
      transactions: []
    })),
    getHealth: vi.fn().mockResolvedValue({ ok: true, version: '0.1.0' })
  }
}

describe('App', () => {
  beforeEach(() => {
    window.legalDesk = createBridge()
  })

  it('calculates the rolling seven-day window across month and year boundaries', () => {
    expect(getWeekEnd('2026-08-10')).toBe('2026-08-16')
    expect(getWeekEnd('2026-12-29')).toBe('2027-01-04')
  })

  it('loads the snapshot and navigates among real areas', async () => {
    render(<App />)

    expect(await screen.findByText('Bom dia, Equipe Demo.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /contatos/i }))
    expect(screen.getByRole('heading', { name: 'Contatos' })).toBeInTheDocument()
    expect(screen.getByText('Ana Martins')).toBeInTheDocument()
  })

  it('completes a task through the exposed desktop bridge', async () => {
    render(<App />)
    await screen.findByText('Revisar manifestação')

    await userEvent.click(screen.getByRole('button', { name: /concluir revisar manifestação/i }))

    expect(window.legalDesk.completeTask).toHaveBeenCalledWith('t1')
    await waitFor(() => expect(screen.queryByText('Revisar manifestação')).not.toBeInTheDocument())
  })

  it('creates a recurring activity owned by Equipe Demo', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')

    await userEvent.click(screen.getByRole('button', { name: 'Atividades' }))
    await userEvent.click(screen.getByRole('button', { name: 'Nova tarefa' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Título da tarefa' }), 'Revisar publicações')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /^Recorrência/ }), 'weekly')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar tarefa' }))

    await waitFor(() => expect(window.legalDesk.createTask).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Revisar publicações',
      ownerId: 'u1',
      recurrence: 'weekly'
    })))
  })

  it('edits and deletes a pending activity while preserving the desktop boundary', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Atividades' }))

    await userEvent.click(screen.getByRole('button', { name: 'Editar tarefa Revisar manifestação' }))
    const title = screen.getByRole('textbox', { name: 'Título da tarefa' })
    await userEvent.clear(title)
    await userEvent.type(title, 'Revisar manifestação final')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(window.legalDesk.updateTask).toHaveBeenCalledWith('t1', expect.objectContaining({
      title: 'Revisar manifestação final',
      ownerId: 'u1'
    })))
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir tarefa Revisar manifestação final' }))

    await waitFor(() => expect(window.legalDesk.deleteTask).toHaveBeenCalledWith('t1'))
    confirm.mockRestore()
  })

  it('creates a contact from the accessible drawer', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')

    await userEvent.click(screen.getAllByRole('button', { name: 'Novo contato' })[0])
    await userEvent.type(screen.getByRole('textbox', { name: 'Nome completo' }), 'Beatriz Souza')
    await userEvent.type(screen.getByRole('textbox', { name: 'E-mail' }), 'bia@example.test')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar contato' }))

    await waitFor(() => expect(window.legalDesk.createContact).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Beatriz Souza',
      email: 'bia@example.test',
      ownerId: 'u1'
    })))
  })

  it('moves an opportunity through the CRM bridge', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')

    await userEvent.click(screen.getByRole('button', { name: 'CRM' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mover Carlos Lima para' }), 'diagnosis')

    await waitFor(() => expect(window.legalDesk.moveOpportunity).toHaveBeenCalledWith('o1', 'diagnosis'))
  })

  it('creates a matter from the processes area', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')

    await userEvent.click(screen.getByRole('button', { name: 'Processos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Novo processo' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Assunto do processo' }), 'Ação de cobrança')
    await userEvent.type(screen.getByRole('combobox', { name: 'Cliente (opcional)' }), 'Ana Martins')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar processo' }))

    await waitFor(() => expect(window.legalDesk.createMatter).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Ação de cobrança',
      clientId: 'c1',
      ownerId: 'u1'
    })))
  })

  it('leaves the new project client field empty by default', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Processos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Novo processo' }))

    expect(screen.getByRole('combobox', { name: 'Cliente (opcional)' })).toHaveValue('')
  })

  it('creates a basic client when a new project receives a typed name', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Processos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Novo processo' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Assunto do processo' }), 'Ação de cobrança')
    await userEvent.type(screen.getByRole('combobox', { name: 'Cliente (opcional)' }), 'Beatriz Souza')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar processo' }))

    await waitFor(() => expect(window.legalDesk.createContact).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Beatriz Souza',
      origin: 'Novo projeto'
    })))
    await waitFor(() => expect(window.legalDesk.createMatter).toHaveBeenCalledWith(expect.objectContaining({
      clientId: 'c2'
    })))
  })

  it('edits a process from its detail drawer', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Processos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Abrir processo Revisão contratual' }))
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))

    const title = screen.getByRole('textbox', { name: 'Assunto do processo' })
    await userEvent.clear(title)
    await userEvent.type(title, 'Processo revisado')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(window.legalDesk.updateMatter).toHaveBeenCalledWith('m1', expect.objectContaining({
      title: 'Processo revisado',
      clientId: 'c1'
    })))
  })

  it('deletes a process after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Processos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Abrir processo Revisão contratual' }))
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))

    await waitFor(() => expect(window.legalDesk.deleteMatter).toHaveBeenCalledWith('m1'))
    confirm.mockRestore()
  })

  it('opens global search with the keyboard and queries the desktop bridge', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')

    await userEvent.keyboard('{Control>}k{/Control}')
    const field = screen.getByRole('combobox', { name: /buscar em todo o escritório/i })
    await userEvent.type(field, 'Ana')

    await waitFor(() => expect(window.legalDesk.search).toHaveBeenCalledWith('Ana'))
    expect(await screen.findByText('Ana Martins')).toBeInTheDocument()

    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(screen.getByRole('heading', { name: 'Contatos' })).toBeInTheDocument()
  })

  it('routes task search results to the activities area', async () => {
    const bridge = createBridge()
    vi.mocked(bridge.search).mockResolvedValue([
      { id: 't1', type: 'task', title: 'Revisar manifestação', subtitle: 'Tarefa' }
    ])
    window.legalDesk = bridge
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')

    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.type(screen.getByRole('combobox', { name: /buscar em todo o escritório/i }), 'Revisar')
    await screen.findByRole('option', { name: /revisar manifestação/i })
    await userEvent.keyboard('{ArrowDown}{Enter}')

    expect(await screen.findByRole('heading', { name: 'Atividades' })).toBeInTheDocument()
  })

  it('returns focus to the search trigger when the dialog closes', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    const trigger = screen.getByRole('button', { name: /buscar no escritório/i })

    await userEvent.click(trigger)
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /buscar em todo o escritório/i })).toHaveFocus()
    })
    await userEvent.keyboard('{Escape}')

    expect(trigger).toHaveFocus()
  })

  it('renders a real month grid in the agenda', async () => {
    const { container } = render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Agenda' }))
    expect(container.querySelectorAll('.calendar-day')).toHaveLength(7)

    await userEvent.click(screen.getByRole('button', { name: 'Mês' }))
    expect(container.querySelectorAll('.calendar-day').length).toBeGreaterThanOrEqual(35)
    expect(screen.getByText('agosto de 2026')).toBeInTheDocument()
  })

  it('creates a calendar event from an empty day', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Agenda' }))

    await userEvent.click(screen.getByRole('button', { name: 'Adicionar compromisso em 2026-08-09' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Título' }), 'Audiência de conciliação')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar compromisso' }))

    await waitFor(() => expect(window.legalDesk.createCalendarEvent).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Audiência de conciliação',
      date: '2026-08-09',
      startTime: '09:00',
      endTime: '10:00'
    })))
  })

  it('creates a financial transaction from the finance area', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Financeiro' }))
    await userEvent.click(screen.getByRole('button', { name: 'Novo lançamento' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Descrição' }), 'Custas processuais')
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Valor (R$)' }), '125.50')
    await userEvent.type(screen.getByRole('textbox', { name: 'Categoria' }), 'Custas')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }))

    await waitFor(() => expect(window.legalDesk.createFinancialTransaction).toHaveBeenCalledWith(expect.objectContaining({
      description: 'Custas processuais',
      amountCents: 12550,
      type: 'income',
      status: 'paid'
    })))
  })

  it('opens local settings without exposing external integrations', async () => {
    render(<App />)
    await screen.findByText('Bom dia, Equipe Demo.')

    await userEvent.click(screen.getByRole('button', { name: 'Configurações' }))
    expect(screen.getByRole('heading', { name: 'Configurações' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Dados do programa' })).toBeInTheDocument()
    expect(screen.queryByText(/integrações externas/i)).not.toBeInTheDocument()
  })
})
