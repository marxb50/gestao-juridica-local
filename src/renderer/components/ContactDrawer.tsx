import { useEffect, useRef, useState } from 'react'
import { Building2, ContactRound, LoaderCircle, X } from 'lucide-react'
import type { Contact, ContactInput, User } from '../../shared/models'
import { formatPhone } from '../lib/format'
import { useDialogFocus } from '../lib/useDialogFocus'

interface ContactDrawerProps {
  open: boolean
  users: User[]
  contact?: Contact | null
  onClose: () => void
  onCreate: (input: ContactInput) => Promise<Contact>
  onUpdate?: (id: string, input: ContactInput) => Promise<Contact>
}

export function ContactDrawer({ open, users, contact = null, onClose, onCreate, onUpdate }: ContactDrawerProps): React.JSX.Element | null {
  const [kind, setKind] = useState<ContactInput['kind']>(contact?.kind ?? 'person')
  const [phone, setPhone] = useState(contact?.phone ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const isEditing = contact !== null

  useDialogFocus(open, dialogRef)

  useEffect(() => {
    if (!open) return
    const focusTimer = window.setTimeout(() => nameRef.current?.focus(), 80)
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

  const submit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const input: ContactInput = {
      name: String(data.get('name') ?? '').trim(),
      kind,
      email: String(data.get('email') ?? '').trim(),
      phone,
      origin: String(data.get('origin') ?? '').trim(),
      ownerId: String(data.get('ownerId') ?? ''),
      notes: String(data.get('notes') ?? '').trim()
    }

    setPending(true)
    setError(null)
    try {
      if (contact && onUpdate) {
        await onUpdate(contact.id, input)
      } else {
        await onCreate(input)
      }
      formRef.current?.reset()
      setKind('person')
      setPhone('')
      onClose()
    } catch {
      setError('Não foi possível salvar. Revise os campos e tente novamente.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !pending && onClose()}>
      <aside ref={dialogRef} className="contact-drawer" role="dialog" aria-modal="true" aria-labelledby="contact-drawer-title" tabIndex={-1}>
        <header className="contact-drawer__header">
          <div>
            <span className="eyebrow">Relacionamento</span>
            <h2 id="contact-drawer-title">{isEditing ? 'Editar contato' : 'Novo contato'}</h2>
            <p>{isEditing ? 'Atualize os dados sem perder o histórico local.' : 'Registre uma pessoa ou empresa para iniciar o atendimento.'}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={pending} aria-label="Fechar novo contato">
            <X size={19} />
          </button>
        </header>

        <form ref={formRef} className="contact-form" onSubmit={(event) => void submit(event)}>
          <fieldset className="kind-selector">
            <legend>Tipo de contato</legend>
            <label className={kind === 'person' ? 'is-selected' : ''}>
              <input type="radio" name="kind" value="person" checked={kind === 'person'} onChange={() => setKind('person')} />
              <ContactRound size={18} aria-hidden="true" />
              Pessoa
            </label>
            <label className={kind === 'company' ? 'is-selected' : ''}>
              <input type="radio" name="kind" value="company" checked={kind === 'company'} onChange={() => setKind('company')} />
              <Building2 size={18} aria-hidden="true" />
              Empresa
            </label>
          </fieldset>

          <label className="field field--full">
            <span>{kind === 'person' ? 'Nome completo' : 'Razão social'}</span>
            <input ref={nameRef} required minLength={2} maxLength={160} name="name" defaultValue={contact?.name ?? ''} placeholder={kind === 'person' ? 'Ex.: Beatriz Nogueira' : 'Ex.: Horizonte Comércio Ltda.'} />
          </label>

          <div className="field-row">
            <label className="field">
              <span>E-mail</span>
              <input type="email" name="email" defaultValue={contact?.email ?? ''} placeholder="nome@exemplo.com" />
            </label>
            <label className="field">
              <span>Telefone</span>
              <input
                inputMode="tel"
                name="phone"
                value={phone}
                maxLength={16}
                placeholder="(00) 00000-0000"
                onChange={(event) => setPhone(formatPhone(event.target.value))}
              />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>Origem</span>
              <select name="origin" required defaultValue={contact?.origin ?? 'Indicação'}>
                <option>Indicação</option>
                <option>Site</option>
                <option>Evento</option>
                <option>Redes sociais</option>
                <option>Outro</option>
              </select>
            </label>
            <label className="field">
              <span>Responsável</span>
              <select name="ownerId" required defaultValue={contact?.ownerId ?? users[0]?.id}>
                {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
              </select>
            </label>
          </div>

          <label className="field field--full">
            <span>Observações</span>
            <textarea name="notes" maxLength={2000} rows={5} defaultValue={contact?.notes ?? ''} placeholder="Contexto inicial, preferências de contato ou próximos passos…" />
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="contact-form__footer">
            <span>Os dados ficam somente neste computador.</span>
            <div>
              <button type="button" className="secondary-button" onClick={onClose} disabled={pending}>Cancelar</button>
              <button type="submit" className="primary-button" disabled={pending}>
                {pending && <LoaderCircle className="spin" size={16} aria-hidden="true" />}
                {pending ? 'Salvando…' : isEditing ? 'Salvar alterações' : 'Salvar contato'}
              </button>
            </div>
          </footer>
        </form>
      </aside>
    </div>
  )
}
