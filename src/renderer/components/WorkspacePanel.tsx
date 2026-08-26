import { useEffect, useRef, useState } from 'react'
import { BellRing, CalendarDays, CheckCircle2, CircleHelp, FileSearch, Landmark, ShieldCheck, X } from 'lucide-react'
import type {
  AppSnapshot,
  Theme
} from '../../shared/models'
import type { Area } from '../navigation'
import { formatCurrency, formatDate } from '../lib/format'
import { useDialogFocus } from '../lib/useDialogFocus'
import { SettingsPanel } from './SettingsPanel'

export type WorkspacePanelKind = 'notifications' | 'settings' | 'help'

interface WorkspacePanelProps {
  kind: WorkspacePanelKind | null
  snapshot: AppSnapshot
  theme: Theme
  onThemeChange: (theme: Theme) => void
  onNavigate: (area: Area) => void
  onSaveData: () => Promise<void>
  onRestoreData: () => Promise<void>
  onResetData: (confirmation: 'RESETAR') => Promise<void>
  onClose: () => void
}

const panelCopy = {
  notifications: { eyebrow: 'Central de atenção', title: 'Notificações', description: 'Prazos, agenda e financeiro que pedem ação.' },
  settings: { eyebrow: 'Controle local', title: 'Configurações', description: 'Aparência e dados mantidos neste computador.' },
  help: { eyebrow: 'Ajuda e suporte', title: 'Central de ajuda', description: 'Atalhos e limites desta versão local.' }
}

export function WorkspacePanel({
  kind,
  snapshot,
  theme,
  onThemeChange,
  onNavigate,
  onSaveData,
  onRestoreData,
  onResetData,
  onClose
}: WorkspacePanelProps): React.JSX.Element | null {
  const dialogRef = useRef<HTMLElement>(null)
  const [childDialogOpen, setChildDialogOpen] = useState(false)
  useDialogFocus(kind !== null && !childDialogOpen, dialogRef)

  useEffect(() => {
    if (kind !== 'settings') setChildDialogOpen(false)
  }, [kind])

  useEffect(() => {
    if (!kind) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !childDialogOpen) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [childDialogOpen, kind, onClose])

  if (!kind) return null
  const copy = panelCopy[kind]
  const navigate = (area: Area): void => { onNavigate(area); onClose() }
  const pendingTasks = snapshot.tasks.filter((task) => task.status === 'pending')
  const urgentTasks = pendingTasks.filter((task) => task.fatal || task.dueDate <= snapshot.meta.demoDate).slice(0, 5)
  const upcomingEvents = snapshot.calendarEvents.filter((event) => event.status === 'pending' && event.date >= snapshot.meta.demoDate).slice(0, 3)
  const overdueTransactions = snapshot.transactions.filter((item) => item.status === 'overdue')

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside ref={dialogRef} className="contact-drawer workspace-panel" role="dialog" aria-modal="true" aria-labelledby="workspace-panel-title" tabIndex={-1}>
        <header className="contact-drawer__header">
          <div><span className="eyebrow">{copy.eyebrow}</span><h2 id="workspace-panel-title">{copy.title}</h2><p>{copy.description}</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={`Fechar ${copy.title.toLocaleLowerCase('pt-BR')}`}><X size={19} /></button>
        </header>

        <div className="workspace-panel__body">
          {kind === 'notifications' && (
            <>
              <section className="utility-hero"><BellRing size={20} /><div><strong>{urgentTasks.length + upcomingEvents.length + overdueTransactions.length} itens em atenção</strong><span>Baseados nos dados armazenados neste computador.</span></div></section>
              <section className="utility-section"><header><FileSearch size={17} /><div><h3>Prazos e tarefas</h3><small>{urgentTasks.length} prioritárias</small></div><button type="button" className="text-button" onClick={() => navigate('dashboard')}>Ver painel</button></header>{urgentTasks.map((task) => <article className="notification-row" key={task.id}><span className={task.dueDate < snapshot.meta.demoDate ? 'is-danger' : ''}>{formatDate(task.dueDate, { day: '2-digit', month: 'short' })}</span><div><strong>{task.title}</strong><small>{task.fatal ? 'Prazo fatal' : task.kind}</small></div></article>)}</section>
              <section className="utility-section"><header><CalendarDays size={17} /><div><h3>Agenda</h3><small>Próximos compromissos</small></div><button type="button" className="text-button" onClick={() => navigate('calendar')}>Abrir agenda</button></header>{upcomingEvents.map((event) => <article className="notification-row" key={event.id}><span>{formatDate(event.date, { day: '2-digit', month: 'short' })}</span><div><strong>{event.title}</strong><small>{event.startTime}–{event.endTime}</small></div></article>)}</section>
              <section className="utility-section"><header><Landmark size={17} /><div><h3>Financeiro</h3><small>{overdueTransactions.length} em atraso</small></div><button type="button" className="text-button" onClick={() => navigate('finance')}>Ver financeiro</button></header>{overdueTransactions.map((item) => <article className="notification-row" key={item.id}><span className="is-danger">{formatCurrency(item.amountCents)}</span><div><strong>{item.description}</strong><small>{item.category}</small></div></article>)}</section>
            </>
          )}

          {kind === 'settings' && (
            <SettingsPanel
              theme={theme}
              onThemeChange={onThemeChange}
              onSaveData={onSaveData}
              onRestoreData={onRestoreData}
              onResetData={onResetData}
              onModalStateChange={setChildDialogOpen}
            />
          )}

          {kind === 'help' && (
            <>
              <section className="utility-hero"><CircleHelp size={20} /><div><strong>Aplicativo totalmente local</strong><span>Contatos, processos, agenda e financeiro ficam no SQLite deste computador.</span></div></section>
              <section className="utility-section"><header><CheckCircle2 size={17} /><div><h3>Atalhos rápidos</h3><small>Para ganhar velocidade</small></div></header><div className="shortcut-list"><span><kbd>Ctrl</kbd><kbd>K</kbd> Busca global</span><span><kbd>Esc</kbd> Fecha painéis</span><span><kbd>Tab</kbd> Navega pelos controles</span></div></section>
              <section className="utility-section"><header><ShieldCheck size={17} /><div><h3>Privacidade por padrão</h3><small>Nenhuma integração externa está incluída</small></div></header><p className="utility-section__copy">A demonstração não envia dados para serviços externos. Backups e exportações são iniciados manualmente pelo usuário.</p></section>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
