import { useEffect, useRef, useState } from 'react'
import { CalendarCheck2, LoaderCircle, Repeat2, UserRoundCheck, X } from 'lucide-react'
import type { Matter, Task, TaskInput } from '../../shared/models'
import { useDialogFocus } from '../lib/useDialogFocus'

interface TaskDrawerProps {
  open: boolean
  matters: Matter[]
  currentUserId: string
  referenceDate: string
  task?: Task | null
  onClose: () => void
  onCreate: (input: TaskInput) => Promise<Task>
  onUpdate?: (id: string, input: TaskInput) => Promise<Task>
}

export function TaskDrawer({
  open,
  matters,
  currentUserId,
  referenceDate,
  task = null,
  onClose,
  onCreate,
  onUpdate
}: TaskDrawerProps): React.JSX.Element | null {
  const [recurrence, setRecurrence] = useState<TaskInput['recurrence']>(task?.recurrence ?? 'none')
  const [fatal, setFatal] = useState(task?.fatal ?? false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const isEditing = task !== null

  useDialogFocus(open, dialogRef)

  useEffect(() => {
    if (!open) return
    setRecurrence(task?.recurrence ?? 'none')
    setFatal(task?.fatal ?? false)
    setError(null)
    const focusTimer = window.setTimeout(() => titleRef.current?.focus(), 80)
    return () => window.clearTimeout(focusTimer)
  }, [open, task])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, open, pending])

  if (!open) return null

  const submit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const input: TaskInput = {
      title: String(data.get('title') ?? '').trim(),
      matterId: String(data.get('matterId') ?? ''),
      ownerId: currentUserId,
      dueDate: String(data.get('dueDate') ?? ''),
      dueTime: String(data.get('dueTime') ?? ''),
      kind: String(data.get('kind') ?? '').trim(),
      fatal,
      priority: String(data.get('priority') ?? 'normal') as TaskInput['priority'],
      recurrence
    }

    setPending(true)
    setError(null)
    try {
      if (task && onUpdate) await onUpdate(task.id, input)
      else await onCreate(input)
      formRef.current?.reset()
      onClose()
    } catch {
      setError('Não foi possível salvar a tarefa. Revise os campos e tente novamente.')
    } finally {
      setPending(false)
    }
  }

  const minimumDueDate = task && task.dueDate < referenceDate ? task.dueDate : referenceDate

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !pending && onClose()}>
      <aside ref={dialogRef} className="contact-drawer task-drawer" role="dialog" aria-modal="true" aria-labelledby="task-drawer-title" tabIndex={-1}>
        <header className="contact-drawer__header">
          <div>
            <span className="eyebrow">Agenda operacional</span>
            <h2 id="task-drawer-title">{isEditing ? 'Editar tarefa' : 'Nova tarefa'}</h2>
            <p>{isEditing ? 'Ajuste a atividade pendente antes de concluí-la.' : 'Transforme o próximo passo em uma atividade clara e rastreável.'}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={pending} aria-label="Fechar tarefa"><X size={19} /></button>
        </header>

        <form ref={formRef} className="contact-form task-form" onSubmit={(event) => void submit(event)}>
          <div className="form-intro-card">
            <CalendarCheck2 size={18} aria-hidden="true" />
            <span><strong>Registro local e verificável</strong><small>A criação, a alteração e a conclusão ficam preservadas no histórico do escritório.</small></span>
          </div>

          <label className="field field--full">
            <span>Título da tarefa</span>
            <input ref={titleRef} required minLength={3} maxLength={180} name="title" defaultValue={task?.title ?? ''} placeholder="Ex.: Protocolar manifestação" />
          </label>

          <label className="field field--full">
            <span>Processo (opcional)</span>
            <select name="matterId" defaultValue={task?.matterId ?? ''}>
              <option value="">Sem processo vinculado</option>
              {matters.filter((matter) => matter.status !== 'archived').map((matter) => <option key={matter.id} value={matter.id}>{matter.reference} · {matter.title}</option>)}
            </select>
          </label>

          <div className="field-row">
            <label className="field">
              <span>Data</span>
              <input type="date" required name="dueDate" min={minimumDueDate} defaultValue={task?.dueDate ?? referenceDate} />
            </label>
            <label className="field">
              <span>Horário (opcional)</span>
              <input type="time" name="dueTime" defaultValue={task?.dueTime ?? ''} />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>Tipo</span>
              <input name="kind" required minLength={2} maxLength={80} list="task-kind-suggestions" defaultValue={task?.kind ?? 'Prazo'} placeholder="Ex.: Protocolo" />
              <datalist id="task-kind-suggestions">
                <option value="Prazo" />
                <option value="Protocolo" />
                <option value="Revisão" />
                <option value="Parecer" />
                <option value="Contato" />
                <option value="Conferência" />
                <option value="Audiência" />
              </datalist>
            </label>
            <label className="field">
              <span>Prioridade</span>
              <select name="priority" defaultValue={task?.priority ?? 'normal'}>
                <option value="normal">Normal</option>
                <option value="important">Importante</option>
                <option value="urgent">Urgente</option>
              </select>
            </label>
          </div>

          <label className="field field--full">
            <span>Recorrência</span>
            <span className="task-recurrence-control">
              <Repeat2 size={16} aria-hidden="true" />
              <select name="recurrence" value={recurrence} onChange={(event) => setRecurrence(event.target.value as TaskInput['recurrence'])}>
                <option value="none">Não repetir</option>
                <option value="daily">Todos os dias</option>
                <option value="weekly">Toda semana</option>
                <option value="monthly">Todo mês</option>
              </select>
            </span>
            <small className="field-hint">Ao concluir uma rotina, a próxima ocorrência nasce separada. Assim, o histórico nunca desaparece.</small>
          </label>

          <label className={`task-fatal-toggle${fatal ? ' is-selected' : ''}`}>
            <input type="checkbox" name="fatal" checked={fatal} onChange={(event) => setFatal(event.target.checked)} />
            <span><strong>Prazo fatal</strong><small>Destaque esta atividade como prazo jurídico crítico.</small></span>
          </label>

          <div className="task-owner-card" aria-label="Responsável pela tarefa: Equipe Demo">
            <span><UserRoundCheck size={17} /></span>
            <div><small>Responsável</small><strong>Equipe Demo</strong></div>
            <em>Equipe única</em>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="contact-form__footer">
            <button type="button" className="secondary-button" onClick={onClose} disabled={pending}>Cancelar</button>
            <button type="submit" className="primary-button" disabled={pending}>
              {pending && <LoaderCircle className="spin" size={16} aria-hidden="true" />}
              {pending ? 'Salvando…' : isEditing ? 'Salvar alterações' : 'Salvar tarefa'}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  )
}
