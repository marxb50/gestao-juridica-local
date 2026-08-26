import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, LoaderCircle, RefreshCw } from 'lucide-react'
import type {
  AppSnapshot,
  CalendarEvent,
  CalendarEventInput,
  ContactInput,
  FinancialTransaction,
  FinancialTransactionInput,
  MatterInput,
  Opportunity,
  OpportunityStage,
  SearchResult,
  Task,
  TaskInput,
  Theme,
  User
} from '../shared/models'
import { ContactDrawer } from './components/ContactDrawer'
import { CalendarEventDrawer } from './components/CalendarEventDrawer'
import { MatterDrawer } from './components/MatterDrawer'
import { FinancialTransactionDrawer } from './components/FinancialTransactionDrawer'
import { TaskDrawer } from './components/TaskDrawer'
import { SearchPalette } from './components/SearchPalette'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { WorkspacePanel, type WorkspacePanelKind } from './components/WorkspacePanel'
import type { Area } from './navigation'
import { toCsv } from './lib/export'
import { ActivitiesPage } from './pages/ActivitiesPage'
import { CalendarPage } from './pages/CalendarPage'
import { ContactsPage } from './pages/ContactsPage'
import { CrmPage } from './pages/CrmPage'
import { DashboardPage } from './pages/DashboardPage'
import { FinancePage } from './pages/FinancePage'
import { MattersPage } from './pages/MattersPage'

interface Notice {
  tone: 'success' | 'error'
  message: string
}

function getInitialTheme(): Theme {
  const savedTheme = window.localStorage.getItem('legaldesk-theme')
  if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function getWeekEnd(referenceDate: string): string {
  const [year, month, day] = referenceDate.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + 6))
  return date.toISOString().slice(0, 10)
}

const fallbackUser: User = {
  id: 'local-user',
  name: 'Equipe Demo',
  initials: 'ED',
  role: 'manager',
  color: '#226e64'
}

function calculateFinanceMetrics(snapshot: AppSnapshot, transactions: FinancialTransactionInput[] | AppSnapshot['transactions']): AppSnapshot['metrics'] {
  const monthPrefix = snapshot.meta.demoDate.slice(0, 7)
  const paidThisMonth = transactions.filter((transaction) => transaction.status === 'paid' && transaction.date.startsWith(monthPrefix))
  const monthIncomeCents = paidThisMonth
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amountCents, 0)
  const monthExpenseCents = paidThisMonth
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amountCents, 0)
  return {
    ...snapshot.metrics,
    monthIncomeCents,
    monthExpenseCents,
    monthResultCents: monthIncomeCents - monthExpenseCents,
    receivableCents: transactions
      .filter((transaction) => transaction.type === 'income' && transaction.status === 'planned')
      .reduce((total, transaction) => total + transaction.amountCents, 0)
  }
}

export function App(): React.JSX.Element {
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null)
  const [area, setArea] = useState<Area>('dashboard')
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [contactDrawerOpen, setContactDrawerOpen] = useState(false)
  const [contactToEdit, setContactToEdit] = useState<AppSnapshot['contacts'][number] | null>(null)
  const [matterDrawerOpen, setMatterDrawerOpen] = useState(false)
  const [matterToEdit, setMatterToEdit] = useState<AppSnapshot['matters'][number] | null>(null)
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false)
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null)
  const [calendarEventDrawerOpen, setCalendarEventDrawerOpen] = useState(false)
  const [calendarEventDate, setCalendarEventDate] = useState<string | null>(null)
  const [calendarEventToEdit, setCalendarEventToEdit] = useState<CalendarEvent | null>(null)
  const [financialTransactionDrawerOpen, setFinancialTransactionDrawerOpen] = useState(false)
  const [financialTransactionToEdit, setFinancialTransactionToEdit] = useState<FinancialTransaction | null>(null)
  const [workspacePanel, setWorkspacePanel] = useState<WorkspacePanelKind | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadSnapshot = useCallback(async (): Promise<void> => {
    setLoadError(null)
    try {
      const nextSnapshot = await window.legalDesk.getSnapshot()
      setSnapshot(nextSnapshot)
    } catch {
      setLoadError('Não foi possível abrir os dados locais do escritório.')
    }
  }, [])

  useEffect(() => {
    void loadSnapshot()
  }, [loadSnapshot])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem('legaldesk-theme', theme)
  }, [theme])

  useEffect(() => {
    if (!window.matchMedia) return
    const compactLayout = window.matchMedia('(max-width: 1180px)')
    const syncSidebar = (matches: boolean): void => setSidebarCollapsed(matches)
    syncSidebar(compactLayout.matches)
    const onChange = (event: MediaQueryListEvent): void => syncSidebar(event.matches)
    compactLayout.addEventListener?.('change', onChange)
    return () => compactLayout.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase('pt-BR') === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 3600)
    return () => window.clearTimeout(timer)
  }, [notice])

  const handleCreateContact = async (input: ContactInput): Promise<AppSnapshot['contacts'][number]> => {
    const contact = await window.legalDesk.createContact(input)
    setSnapshot((current) => current ? { ...current, contacts: [contact, ...current.contacts] } : current)
    setNotice({ tone: 'success', message: `${contact.name} foi adicionado à base.` })
    return contact
  }

  const handleUpdateContact = async (id: string, input: ContactInput): Promise<AppSnapshot['contacts'][number]> => {
    const contact = await window.legalDesk.updateContact(id, input)
    setSnapshot((current) => current ? {
      ...current,
      contacts: current.contacts.map((item) => item.id === id ? contact : item)
    } : current)
    setNotice({ tone: 'success', message: `${contact.name} foi atualizado.` })
    return contact
  }

  const handleDeleteContact = async (id: string): Promise<void> => {
    if (!window.confirm('Excluir este contato? Essa ação só é permitida sem processos ativos.')) return
    try {
      await window.legalDesk.deleteContact(id)
      setSnapshot((current) => current ? { ...current, contacts: current.contacts.filter((item) => item.id !== id) } : current)
      setContactToEdit(null)
      setNotice({ tone: 'success', message: 'Contato excluído.' })
    } catch (error) {
      setNotice({ tone: 'error', message: error instanceof Error ? error.message : 'Não foi possível excluir o contato.' })
    }
  }

  const handleMoveOpportunity = async (opportunity: Opportunity, stage: OpportunityStage): Promise<void> => {
    try {
      const moved = await window.legalDesk.moveOpportunity(opportunity.id, stage)
      setSnapshot((current) => current ? {
        ...current,
        opportunities: current.opportunities.map((item) => item.id === moved.id ? moved : item)
      } : current)
      setNotice({ tone: 'success', message: `${moved.clientName} avançou no funil.` })
    } catch {
      setNotice({ tone: 'error', message: 'Não foi possível mover a oportunidade.' })
    }
  }

  const handleCreateMatter = async (input: MatterInput): Promise<AppSnapshot['matters'][number]> => {
    const matter = await window.legalDesk.createMatter(input)
    setSnapshot((current) => current ? {
      ...current,
      matters: [matter, ...current.matters],
      contacts: current.contacts.map((contact) => contact.id === matter.clientId
        ? { ...contact, activeMatters: contact.activeMatters + 1 }
        : contact),
      metrics: { ...current.metrics, activeMatters: current.metrics.activeMatters + 1 }
    } : current)
    setNotice({ tone: 'success', message: `${matter.reference} foi aberto e indexado.` })
    return matter
  }

  const handleUpdateMatter = async (id: string, input: MatterInput): Promise<AppSnapshot['matters'][number]> => {
    const matter = await window.legalDesk.updateMatter(id, input)
    setSnapshot((current) => {
      if (!current) return current
      const previous = current.matters.find((item) => item.id === id)
      const clientChanged = previous?.clientId !== matter.clientId
      return {
        ...current,
        matters: current.matters.map((item) => item.id === id ? matter : item),
        contacts: clientChanged ? current.contacts.map((contact) => {
          let delta = 0
          if (previous?.status === 'active' && previous.clientId === contact.id) delta -= 1
          if (matter.status === 'active' && matter.clientId === contact.id) delta += 1
          return delta === 0 ? contact : { ...contact, activeMatters: Math.max(0, contact.activeMatters + delta) }
        }) : current.contacts,
        metrics: current.metrics
      }
    })
    setNotice({ tone: 'success', message: `${matter.reference} foi atualizado.` })
    return matter
  }

  const handleDeleteMatter = async (id: string): Promise<void> => {
    if (!window.confirm('Excluir este processo? Tarefas e lançamentos vinculados serão preservados no histórico.')) return
    try {
      await window.legalDesk.deleteMatter(id)
      setSnapshot((current) => {
        if (!current) return current
        const removed = current.matters.find((item) => item.id === id)
        return {
          ...current,
          matters: current.matters.filter((item) => item.id !== id),
          contacts: removed?.status === 'active' && removed.clientId
            ? current.contacts.map((contact) => contact.id === removed.clientId ? { ...contact, activeMatters: Math.max(0, contact.activeMatters - 1) } : contact)
            : current.contacts,
          metrics: { ...current.metrics, activeMatters: Math.max(0, current.metrics.activeMatters - (removed?.status === 'active' ? 1 : 0)) }
        }
      })
      setMatterToEdit(null)
      setMatterDrawerOpen(false)
      setNotice({ tone: 'success', message: 'Processo excluído.' })
    } catch (error) {
      setNotice({ tone: 'error', message: error instanceof Error ? error.message : 'Não foi possível excluir o processo.' })
    }
  }

  const handleImportMatters = async (inputs: MatterInput[]): Promise<void> => {
    for (const input of inputs) await window.legalDesk.createMatter(input)
    await loadSnapshot()
    setNotice({ tone: 'success', message: `${inputs.length} ${inputs.length === 1 ? 'processo foi importado' : 'processos foram importados'}.` })
  }

  const handleCreateCalendarEvent = async (input: CalendarEventInput): Promise<AppSnapshot['calendarEvents'][number]> => {
    const calendarEvent = await window.legalDesk.createCalendarEvent(input)
    setSnapshot((current) => {
      if (!current) return current
      const weekEnd = getWeekEnd(current.meta.demoDate)
      const countsInWeek = calendarEvent.date >= current.meta.demoDate && calendarEvent.date <= weekEnd
      return {
        ...current,
        calendarEvents: [...current.calendarEvents, calendarEvent]
          .sort((left, right) => `${left.date}${left.startTime}`.localeCompare(`${right.date}${right.startTime}`)),
        metrics: {
          ...current.metrics,
          weekCommitments: countsInWeek ? current.metrics.weekCommitments + 1 : current.metrics.weekCommitments
        }
      }
    })
    setNotice({ tone: 'success', message: `${calendarEvent.title} foi incluído na agenda.` })
    return calendarEvent
  }

  const handleUpdateCalendarEvent = async (id: string, input: CalendarEventInput): Promise<AppSnapshot['calendarEvents'][number]> => {
    const calendarEvent = await window.legalDesk.updateCalendarEvent(id, input)
    setSnapshot((current) => {
      if (!current) return current
      const previous = current.calendarEvents.find((item) => item.id === id)
      const weekEnd = getWeekEnd(current.meta.demoDate)
      const wasCounted = previous?.status === 'pending' && previous.date >= current.meta.demoDate && previous.date <= weekEnd
      const isCounted = calendarEvent.status === 'pending' && calendarEvent.date >= current.meta.demoDate && calendarEvent.date <= weekEnd
      return {
        ...current,
        calendarEvents: current.calendarEvents.map((item) => item.id === id ? calendarEvent : item),
        metrics: { ...current.metrics, weekCommitments: current.metrics.weekCommitments + Number(isCounted) - Number(wasCounted) }
      }
    })
    setNotice({ tone: 'success', message: `${calendarEvent.title} foi atualizado.` })
    return calendarEvent
  }

  const handleDeleteCalendarEvent = async (id: string): Promise<void> => {
    if (!window.confirm('Excluir este compromisso da agenda?')) return
    try {
      await window.legalDesk.deleteCalendarEvent(id)
      setSnapshot((current) => {
        if (!current) return current
        const removed = current.calendarEvents.find((item) => item.id === id)
        const weekEnd = getWeekEnd(current.meta.demoDate)
        const wasCounted = removed?.status === 'pending' && removed.date >= current.meta.demoDate && removed.date <= weekEnd
        return {
          ...current,
          calendarEvents: current.calendarEvents.filter((item) => item.id !== id),
          metrics: { ...current.metrics, weekCommitments: Math.max(0, current.metrics.weekCommitments - Number(wasCounted)) }
        }
      })
      setCalendarEventDrawerOpen(false)
      setCalendarEventToEdit(null)
      setNotice({ tone: 'success', message: 'Compromisso excluído.' })
    } catch (error) {
      setNotice({ tone: 'error', message: error instanceof Error ? error.message : 'Não foi possível excluir o compromisso.' })
    }
  }

  const openCalendarEventDrawer = (date: string | null = null): void => {
    setCalendarEventDate(date)
    setCalendarEventToEdit(null)
    setCalendarEventDrawerOpen(true)
  }

  const openFinancialTransactionDrawer = (): void => {
    setFinancialTransactionToEdit(null)
    setFinancialTransactionDrawerOpen(true)
  }

  const handleCreateFinancialTransaction = async (input: FinancialTransactionInput): Promise<AppSnapshot['transactions'][number]> => {
    const transaction = await window.legalDesk.createFinancialTransaction(input)
    setSnapshot((current) => {
      if (!current) return current
      const transactions = [transaction, ...current.transactions]
      const monthPrefix = current.meta.demoDate.slice(0, 7)
      const paidThisMonth = transactions.filter((item) => item.status === 'paid' && item.date.startsWith(monthPrefix))
      const monthIncomeCents = paidThisMonth.filter((item) => item.type === 'income').reduce((total, item) => total + item.amountCents, 0)
      const monthExpenseCents = paidThisMonth.filter((item) => item.type === 'expense').reduce((total, item) => total + item.amountCents, 0)
      return {
        ...current,
        transactions,
        metrics: {
          ...current.metrics,
          monthIncomeCents,
          monthExpenseCents,
          monthResultCents: monthIncomeCents - monthExpenseCents,
          receivableCents: transactions.filter((item) => item.type === 'income' && item.status === 'planned').reduce((total, item) => total + item.amountCents, 0)
        }
      }
    })
    setNotice({ tone: 'success', message: `${transaction.description} foi lançado no financeiro.` })
    return transaction
  }

  const handleUpdateFinancialTransaction = async (id: string, input: FinancialTransactionInput): Promise<AppSnapshot['transactions'][number]> => {
    const transaction = await window.legalDesk.updateFinancialTransaction(id, input)
    setSnapshot((current) => {
      if (!current) return current
      const transactions = current.transactions.map((item) => item.id === id ? transaction : item)
      return { ...current, transactions, metrics: calculateFinanceMetrics(current, transactions) }
    })
    setNotice({ tone: 'success', message: `${transaction.description} foi atualizado.` })
    return transaction
  }

  const handleDeleteFinancialTransaction = async (id: string): Promise<void> => {
    if (!window.confirm('Excluir este lançamento financeiro?')) return
    try {
      await window.legalDesk.deleteFinancialTransaction(id)
      setSnapshot((current) => {
        if (!current) return current
        const transactions = current.transactions.filter((item) => item.id !== id)
        return { ...current, transactions, metrics: calculateFinanceMetrics(current, transactions) }
      })
      setFinancialTransactionDrawerOpen(false)
      setFinancialTransactionToEdit(null)
      setNotice({ tone: 'success', message: 'Lançamento excluído.' })
    } catch (error) {
      setNotice({ tone: 'error', message: error instanceof Error ? error.message : 'Não foi possível excluir o lançamento.' })
    }
  }

  const exportContacts = async (): Promise<void> => {
    const csv = toCsv(
      ['Nome', 'Tipo', 'E-mail', 'Telefone', 'Origem', 'Processos ativos', 'Observações'],
      snapshot?.contacts.map((contact) => [
        contact.name,
        contact.kind === 'person' ? 'Pessoa' : 'Empresa',
        contact.email,
        contact.phone,
        contact.origin,
        contact.activeMatters,
        contact.notes
      ]) ?? []
    )
    try {
      const result = await window.legalDesk.saveExport({
        suggestedName: `legaldesk-contatos-${snapshot?.meta.demoDate ?? 'exportacao'}.csv`,
        content: csv
      })
      if (result.status === 'saved') setNotice({ tone: 'success', message: 'A planilha de contatos foi salva.' })
    } catch {
      setNotice({ tone: 'error', message: 'Não foi possível salvar a planilha de contatos.' })
    }
  }

  const exportFinancialReport = async (): Promise<void> => {
    const csv = toCsv(
      ['Data', 'Descrição', 'Tipo', 'Valor (R$)', 'Situação', 'Conta', 'Categoria', 'Processo'],
      snapshot?.transactions.map((transaction) => [
        transaction.date,
        transaction.description,
        transaction.type === 'income' ? 'Receita' : 'Despesa',
        (transaction.amountCents / 100).toFixed(2).replace('.', ','),
        transaction.status,
        transaction.account,
        transaction.category,
        snapshot.matters.find((matter) => matter.id === transaction.matterId)?.reference ?? ''
      ]) ?? []
    )
    try {
      const result = await window.legalDesk.saveExport({
        suggestedName: `legaldesk-financeiro-${snapshot?.meta.demoDate ?? 'exportacao'}.csv`,
        content: csv
      })
      if (result.status === 'saved') setNotice({ tone: 'success', message: 'O relatório financeiro foi salvo.' })
    } catch {
      setNotice({ tone: 'error', message: 'Não foi possível salvar o relatório financeiro.' })
    }
  }

  const saveDataBackup = async (): Promise<void> => {
    try {
      const result = await window.legalDesk.saveDataBackup()
      if (result.status === 'saved') {
        setNotice({ tone: 'success', message: 'Dados salvos com sucesso no arquivo escolhido.' })
      }
    } catch {
      setNotice({ tone: 'error', message: 'Não foi possível salvar os dados do programa.' })
    }
  }

  const restoreDataBackup = async (): Promise<void> => {
    try {
      const result = await window.legalDesk.restoreDataBackup()
      if (result.status === 'restored') {
        setSnapshot(result.snapshot)
        setArea('dashboard')
        setWorkspacePanel(null)
        setNotice({ tone: 'success', message: 'Dados do programa antigo anexados com sucesso.' })
      }
    } catch (error) {
      setNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'O arquivo escolhido não pôde ser anexado.'
      })
    }
  }

  const resetAllData = async (confirmation: 'RESETAR'): Promise<void> => {
    try {
      const nextSnapshot = await window.legalDesk.resetAllData(confirmation)
      window.localStorage.removeItem('legaldesk-theme')
      setTheme('light')
      setSnapshot(nextSnapshot)
      setArea('dashboard')
      setWorkspacePanel(null)
      setNotice({ tone: 'success', message: 'Todos os dados locais foram apagados.' })
    } catch {
      setNotice({ tone: 'error', message: 'Não foi possível resetar os dados locais.' })
    }
  }

  const handleCreateTask = async (input: TaskInput): Promise<Task> => {
    const task = await window.legalDesk.createTask(input)
    await loadSnapshot()
    setNotice({ tone: 'success', message: `${task.title} foi incluída nas atividades.` })
    return task
  }

  const handleUpdateTask = async (id: string, input: TaskInput): Promise<Task> => {
    const task = await window.legalDesk.updateTask(id, input)
    await loadSnapshot()
    setNotice({ tone: 'success', message: `${task.title} foi atualizada.` })
    return task
  }

  const handleDeleteTask = async (id: string): Promise<void> => {
    if (!window.confirm('Excluir esta tarefa? O registro da ação será preservado no histórico.')) return
    try {
      await window.legalDesk.deleteTask(id)
      await loadSnapshot()
      setTaskDrawerOpen(false)
      setTaskToEdit(null)
      setNotice({ tone: 'success', message: 'Tarefa excluída.' })
    } catch (error) {
      setNotice({ tone: 'error', message: error instanceof Error ? error.message : 'Não foi possível excluir a tarefa.' })
    }
  }

  const handleCompleteTask = async (task: Task): Promise<void> => {
    try {
      await window.legalDesk.completeTask(task.id)
      await loadSnapshot()
      setNotice({ tone: 'success', message: 'Tarefa concluída e histórico atualizado.' })
    } catch {
      setNotice({ tone: 'error', message: 'Não foi possível concluir a tarefa.' })
    }
  }

  const handleSearchResult = (result: SearchResult): void => {
    const destination: Record<SearchResult['type'], Area> = {
      contact: 'contacts',
      matter: 'matters',
      task: 'activities'
    }
    setArea(destination[result.type])
    setSearchOpen(false)
  }

  if (loadError) {
    return (
      <main className="startup-state">
        <span className="startup-state__mark"><AlertTriangle size={25} /></span>
        <span className="eyebrow">Banco local indisponível</span>
        <h1>Não conseguimos abrir a aplicação.</h1>
        <p>{loadError} Nenhum dado foi alterado.</p>
        <button type="button" className="primary-button" onClick={() => void loadSnapshot()}><RefreshCw size={17} /> Tentar novamente</button>
      </main>
    )
  }

  if (!snapshot) {
    return (
      <main className="startup-state" aria-live="polite">
        <span className="startup-state__mark"><LoaderCircle className="spin" size={26} /></span>
        <span className="eyebrow">Ambiente local</span>
        <h1>Preparando seu escritório…</h1>
        <p>Abrindo a base de dados com segurança.</p>
      </main>
    )
  }

  const currentUser = snapshot.users[0] ?? fallbackUser

  return (
    <div className={`app-shell${sidebarCollapsed ? ' app-shell--collapsed' : ''}`}>
      <Sidebar
        activeArea={area}
        collapsed={sidebarCollapsed}
        onNavigate={setArea}
        onToggle={() => setSidebarCollapsed((value) => !value)}
        onSettings={() => setWorkspacePanel('settings')}
        onHelp={() => setWorkspacePanel('help')}
      />
      <Topbar
        area={area}
        officeName={snapshot.meta.officeName}
        currentUser={currentUser}
        theme={theme}
        onThemeChange={setTheme}
        onSearch={() => setSearchOpen(true)}
        onNewContact={() => setContactDrawerOpen(true)}
        onNotifications={() => setWorkspacePanel('notifications')}
      />

      <main className="main-content" id="main-content">
        {area === 'dashboard' && (
          <DashboardPage
            snapshot={snapshot}
            onCompleteTask={handleCompleteTask}
            onNavigate={setArea}
            onNewTask={() => { setTaskToEdit(null); setTaskDrawerOpen(true) }}
          />
        )}
        {area === 'activities' && (
          <ActivitiesPage
            tasks={snapshot.tasks}
            matters={snapshot.matters}
            auditEvents={snapshot.auditEvents}
            referenceDate={snapshot.meta.demoDate}
            onNewTask={() => { setTaskToEdit(null); setTaskDrawerOpen(true) }}
            onEditTask={(task: Task) => { setTaskToEdit(task); setTaskDrawerOpen(true) }}
            onDeleteTask={handleDeleteTask}
            onCompleteTask={handleCompleteTask}
          />
        )}
        {area === 'crm' && (
          <CrmPage
            opportunities={snapshot.opportunities}
            users={snapshot.users}
            referenceDate={snapshot.meta.demoDate}
            onMove={handleMoveOpportunity}
            onNewContact={() => setContactDrawerOpen(true)}
          />
        )}
        {area === 'matters' && (
          <MattersPage matters={snapshot.matters} contacts={snapshot.contacts} users={snapshot.users} referenceDate={snapshot.meta.demoDate} onNewMatter={() => { setMatterToEdit(null); setMatterDrawerOpen(true) }} onEditMatter={(matter) => { setMatterToEdit(matter); setMatterDrawerOpen(true) }} onDeleteMatter={handleDeleteMatter} onImportMatters={handleImportMatters} />
        )}
        {area === 'contacts' && (
          <ContactsPage contacts={snapshot.contacts} users={snapshot.users} referenceDate={snapshot.meta.demoDate} onNewContact={() => { setContactToEdit(null); setContactDrawerOpen(true) }} onEditContact={(contact) => { setContactToEdit(contact); setContactDrawerOpen(true) }} onDeleteContact={handleDeleteContact} onExport={exportContacts} />
        )}
        {area === 'calendar' && (
          <CalendarPage events={snapshot.calendarEvents} users={snapshot.users} referenceDate={snapshot.meta.demoDate} onNewEvent={openCalendarEventDrawer} onEditEvent={(event) => { setCalendarEventToEdit(event); setCalendarEventDate(event.date); setCalendarEventDrawerOpen(true) }} onDeleteEvent={handleDeleteCalendarEvent} />
        )}
        {area === 'finance' && (
          <FinancePage transactions={snapshot.transactions} metrics={snapshot.metrics} onNewTransaction={openFinancialTransactionDrawer} onEditTransaction={(transaction) => { setFinancialTransactionToEdit(transaction); setFinancialTransactionDrawerOpen(true) }} onDeleteTransaction={handleDeleteFinancialTransaction} onExport={exportFinancialReport} />
        )}
      </main>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} onSelect={handleSearchResult} />
      <ContactDrawer
        key={contactToEdit?.id ?? 'new-contact'}
        open={contactDrawerOpen}
        users={snapshot.users}
        contact={contactToEdit}
        onClose={() => { setContactDrawerOpen(false); setContactToEdit(null) }}
        onCreate={handleCreateContact}
        onUpdate={handleUpdateContact}
      />
      <MatterDrawer
        key={matterToEdit?.id ?? 'new-matter'}
        open={matterDrawerOpen}
        contacts={snapshot.contacts}
        users={snapshot.users}
        referenceDate={snapshot.meta.demoDate}
        matter={matterToEdit}
        onClose={() => { setMatterDrawerOpen(false); setMatterToEdit(null) }}
        onCreateClient={handleCreateContact}
        onCreate={handleCreateMatter}
        onUpdate={handleUpdateMatter}
      />
      <CalendarEventDrawer
        key={calendarEventToEdit?.id ?? `new-event-${calendarEventDate ?? 'default'}`}
        open={calendarEventDrawerOpen}
        users={snapshot.users}
        matters={snapshot.matters}
        referenceDate={snapshot.meta.demoDate}
        selectedDate={calendarEventDate}
        event={calendarEventToEdit}
        onClose={() => { setCalendarEventDrawerOpen(false); setCalendarEventToEdit(null) }}
        onCreate={handleCreateCalendarEvent}
        onUpdate={handleUpdateCalendarEvent}
      />
      <FinancialTransactionDrawer
        key={financialTransactionToEdit?.id ?? 'new-transaction'}
        open={financialTransactionDrawerOpen}
        matters={snapshot.matters}
        referenceDate={snapshot.meta.demoDate}
        transaction={financialTransactionToEdit}
        onClose={() => { setFinancialTransactionDrawerOpen(false); setFinancialTransactionToEdit(null) }}
        onCreate={handleCreateFinancialTransaction}
        onUpdate={handleUpdateFinancialTransaction}
      />
      <TaskDrawer
        key={taskToEdit?.id ?? 'new-task'}
        open={taskDrawerOpen}
        task={taskToEdit}
        matters={snapshot.matters}
        currentUserId={currentUser.id}
        referenceDate={snapshot.meta.demoDate}
        onClose={() => { setTaskDrawerOpen(false); setTaskToEdit(null) }}
        onCreate={handleCreateTask}
        onUpdate={handleUpdateTask}
      />
      <WorkspacePanel
        kind={workspacePanel}
        snapshot={snapshot}
        theme={theme}
        onThemeChange={setTheme}
        onNavigate={setArea}
        onSaveData={saveDataBackup}
        onRestoreData={restoreDataBackup}
        onResetData={resetAllData}
        onClose={() => setWorkspacePanel(null)}
      />

      {notice && (
        <div className={`toast toast--${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          {notice.tone === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{notice.message}</span>
        </div>
      )}
    </div>
  )
}
