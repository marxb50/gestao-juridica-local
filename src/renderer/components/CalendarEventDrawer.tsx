import { useEffect, useRef, useState } from 'react'
import { CalendarPlus, LoaderCircle, X } from 'lucide-react'
import type { CalendarEvent, CalendarEventInput, Matter, User } from '../../shared/models'
import { useDialogFocus } from '../lib/useDialogFocus'

interface CalendarEventDrawerProps {
  open: boolean
  users: User[]
  matters: Matter[]
  referenceDate: string
  selectedDate: string | null
  event?: CalendarEvent | null
  onClose: () => void
  onCreate: (input: CalendarEventInput) => Promise<CalendarEvent>
  onUpdate?: (id: string, input: CalendarEventInput) => Promise<CalendarEvent>
}

export function CalendarEventDrawer({
  open,
  users,
  matters,
  referenceDate,
  selectedDate,
  event = null,
  onClose,
  onCreate,
  onUpdate
}: CalendarEventDrawerProps): React.JSX.Element | null {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const isEditing = event !== null

  useDialogFocus(open, dialogRef)

  useEffect(() => {
    if (!open) return
    const focusTimer = window.setTimeout(() => titleRef.current?.focus(), 80)
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose, open, pending])

  if (!open) return null

  const submit = async (formEvent: React.FormEvent<HTMLFormElement>): Promise<void> => {
    formEvent.preventDefault()
    const data = new FormData(formEvent.currentTarget)
    const input: CalendarEventInput = {
      title: String(data.get('title') ?? '').trim(),
      date: String(data.get('date') ?? ''),
      startTime: String(data.get('startTime') ?? ''),
      endTime: String(data.get('endTime') ?? ''),
      type: String(data.get('type') ?? 'commitment') as CalendarEventInput['type'],
      ownerId: String(data.get('ownerId') ?? ''),
      matterId: String(data.get('matterId') ?? '')
    }

    setPending(true)
    setError(null)
    try {
      if (event && onUpdate) {
        await onUpdate(event.id, input)
      } else {
        await onCreate(input)
      }
      formRef.current?.reset()
      onClose()
    } catch {
      setError('Não foi possível salvar o compromisso. Verifique data e horários.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !pending && onClose()}>
      <aside ref={dialogRef} className="contact-drawer" role="dialog" aria-modal="true" aria-labelledby="calendar-event-title" tabIndex={-1}>
        <header className="contact-drawer__header">
          <div>
            <span className="eyebrow">Agenda da equipe</span>
            <h2 id="calendar-event-title">{isEditing ? 'Editar compromisso' : 'Novo compromisso'}</h2>
            <p>{isEditing ? 'Atualize o horário, tipo ou vínculo processual.' : 'Reserve o horário e, se necessário, vincule o evento a um processo.'}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={pending} aria-label="Fechar novo compromisso"><X size={19} /></button>
        </header>

        <form ref={formRef} className="contact-form" onSubmit={(event) => void submit(event)}>
          <div className="form-intro-card"><CalendarPlus size={18} /><span><strong>Evento local</strong><small>A sincronização com Google e Microsoft pode ser ativada depois nas configurações.</small></span></div>

          <label className="field field--full">
            <span>Título</span>
            <input ref={titleRef} required minLength={3} maxLength={180} name="title" defaultValue={event?.title ?? ''} placeholder="Ex.: Audiência de conciliação" />
          </label>

          <div className="field-row field-row--three">
            <label className="field">
              <span>Data</span>
              <input type="date" name="date" required defaultValue={event?.date ?? selectedDate ?? referenceDate} />
            </label>
            <label className="field">
              <span>Início</span>
              <input type="time" name="startTime" required defaultValue={event?.startTime ?? '09:00'} />
            </label>
            <label className="field">
              <span>Fim</span>
              <input type="time" name="endTime" required defaultValue={event?.endTime ?? '10:00'} />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>Tipo</span>
              <select name="type" required defaultValue={event?.type ?? 'commitment'}>
                <option value="commitment">Compromisso</option>
                <option value="deadline">Prazo</option>
                <option value="task">Tarefa</option>
              </select>
            </label>
            <label className="field">
              <span>Responsável</span>
              <select name="ownerId" required defaultValue={event?.ownerId ?? users[0]?.id}>
                {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </label>
          </div>

          <label className="field field--full">
            <span>Processo (opcional)</span>
            <select name="matterId" defaultValue={event?.matterId ?? ''}>
              <option value="">Sem vínculo processual</option>
              {matters.map((matter) => <option key={matter.id} value={matter.id}>{matter.reference} — {matter.title}</option>)}
            </select>
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="contact-form__footer">
            <button type="button" className="secondary-button" onClick={onClose} disabled={pending}>Cancelar</button>
            <button type="submit" className="primary-button" disabled={pending}>
              {pending && <LoaderCircle className="spin" size={16} />}
              {pending ? 'Salvando…' : isEditing ? 'Salvar alterações' : 'Salvar compromisso'}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  )
}
