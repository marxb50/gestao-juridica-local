import { useEffect, useRef, useState } from 'react'
import { BriefcaseBusiness, LoaderCircle, X } from 'lucide-react'
import type { Contact, ContactInput, Matter, MatterInput, User } from '../../shared/models'
import { normalizeSearchText } from '../lib/format'
import { useDialogFocus } from '../lib/useDialogFocus'

interface MatterDrawerProps {
  open: boolean
  contacts: Contact[]
  users: User[]
  referenceDate: string
  onClose: () => void
  onCreateClient: (input: ContactInput) => Promise<Contact>
  onCreate: (input: MatterInput) => Promise<Matter>
  matter?: Matter | null
  onUpdate?: (id: string, input: MatterInput) => Promise<Matter>
}

export function MatterDrawer({
  open,
  contacts,
  users,
  referenceDate,
  onClose,
  onCreateClient,
  onCreate,
  matter = null,
  onUpdate
}: MatterDrawerProps): React.JSX.Element | null {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const isEditing = matter !== null
  const initialClientName = matter ? contacts.find((contact) => contact.id === matter.clientId)?.name ?? '' : ''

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

  const submit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      const clientName = String(data.get('clientId') ?? '').trim()
      const matchingClient = contacts.find((contact) =>
        contact.id === clientName || normalizeSearchText(contact.name) === normalizeSearchText(clientName)
      )
      let clientId = matchingClient?.id ?? ''
      if (clientName && !matchingClient) {
        const createdClient = await onCreateClient({
          name: clientName,
          kind: 'person',
          email: '',
          phone: '',
          origin: 'Novo projeto',
          ownerId: String(data.get('ownerId') ?? ''),
          notes: 'Cadastro criado ao abrir este projeto.'
        })
        clientId = createdClient.id
      }
      const input: MatterInput = {
        clientId,
        title: String(data.get('title') ?? '').trim(),
        area: String(data.get('area') ?? '').trim(),
        phase: String(data.get('phase') ?? '').trim(),
        ownerId: String(data.get('ownerId') ?? ''),
        cnj: String(data.get('cnj') ?? '').trim(),
        nextDeadline: String(data.get('nextDeadline') ?? '')
      }
      if (matter && onUpdate) {
        await onUpdate(matter.id, input)
      } else {
        await onCreate(input)
      }
      formRef.current?.reset()
      onClose()
    } catch {
      setError('Não foi possível salvar o processo. Revise os campos e tente novamente.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !pending && onClose()}>
      <aside ref={dialogRef} className="contact-drawer" role="dialog" aria-modal="true" aria-labelledby="matter-drawer-title" tabIndex={-1}>
        <header className="contact-drawer__header">
          <div>
            <span className="eyebrow">Carteira jurídica</span>
            <h2 id="matter-drawer-title">{isEditing ? 'Editar processo' : 'Novo processo'}</h2>
            <p>{isEditing ? 'Atualize os dados do caso e mantenha o histórico local consistente.' : 'Abra o caso, defina a fase inicial e preserve o vínculo com o cliente.'}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={pending} aria-label="Fechar novo processo">
            <X size={19} />
          </button>
        </header>

        <form ref={formRef} className="contact-form" onSubmit={(event) => void submit(event)}>
          <div className="form-intro-card">
            <BriefcaseBusiness size={18} aria-hidden="true" />
            <span><strong>Referência automática</strong><small>O aplicativo gera o número interno e registra a criação no histórico local.</small></span>
          </div>

          <label className="field field--full">
            <span>Assunto do processo</span>
            <input ref={titleRef} required minLength={3} maxLength={180} name="title" defaultValue={matter?.title ?? ''} placeholder="Ex.: Ação de obrigação de fazer" />
          </label>

          <label className="field field--full">
            <span>Cliente (opcional)</span>
            <input name="clientId" list="matter-client-suggestions" aria-label="Cliente (opcional)" autoComplete="off" defaultValue={initialClientName} placeholder="Digite o nome do cliente" />
            <datalist id="matter-client-suggestions">
              {contacts.map((contact) => <option key={contact.id} value={contact.name} />)}
            </datalist>
            <small className="field-hint">Digite livremente. Se ainda não existir, o aplicativo cria um cadastro básico ao salvar.</small>
          </label>

          <div className="field-row">
            <label className="field">
              <span>Área jurídica</span>
              <select name="area" required defaultValue={matter?.area ?? 'Cível'}>
                <option>Cível</option>
                <option>Trabalhista</option>
                <option>Empresarial</option>
                <option>Família</option>
                <option>Tributário</option>
                <option>Previdenciário</option>
              </select>
            </label>
            <label className="field">
              <span>Fase inicial</span>
              <select name="phase" required defaultValue={matter?.phase ?? 'Conhecimento'}>
                <option>Conhecimento</option>
                <option>Pré-processual</option>
                <option>Recursal</option>
                <option>Execução</option>
                <option>Administrativo</option>
              </select>
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>Número CNJ (opcional)</span>
              <input name="cnj" maxLength={40} defaultValue={matter?.cnj ?? ''} placeholder="0000000-00.0000.0.00.0000" />
            </label>
            <label className="field">
              <span>Próximo prazo (opcional)</span>
              <input type="date" name="nextDeadline" min={referenceDate} defaultValue={matter?.nextDeadline ?? ''} />
            </label>
          </div>

          <label className="field field--full">
            <span>Responsável</span>
            <select name="ownerId" required defaultValue={matter?.ownerId ?? users[0]?.id}>
              {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
            </select>
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="contact-form__footer">
            <button type="button" className="secondary-button" onClick={onClose} disabled={pending}>Cancelar</button>
            <button type="submit" className="primary-button" disabled={pending}>
              {pending && <LoaderCircle className="spin" size={16} aria-hidden="true" />}
              {pending ? 'Salvando…' : isEditing ? 'Salvar alterações' : 'Salvar processo'}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  )
}
