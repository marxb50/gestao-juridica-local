import { useEffect, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, LoaderCircle, X } from 'lucide-react'
import type { FinancialTransaction, FinancialTransactionInput, Matter } from '../../shared/models'
import { useDialogFocus } from '../lib/useDialogFocus'

interface FinancialTransactionDrawerProps {
  open: boolean
  matters: Matter[]
  referenceDate: string
  transaction?: FinancialTransaction | null
  onClose: () => void
  onCreate: (input: FinancialTransactionInput) => Promise<FinancialTransaction>
  onUpdate?: (id: string, input: FinancialTransactionInput) => Promise<FinancialTransaction>
}

export function FinancialTransactionDrawer({
  open,
  matters,
  referenceDate,
  transaction = null,
  onClose,
  onCreate,
  onUpdate
}: FinancialTransactionDrawerProps): React.JSX.Element | null {
  const [type, setType] = useState<FinancialTransactionInput['type']>(transaction?.type ?? 'income')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const descriptionRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const isEditing = transaction !== null

  useDialogFocus(open, dialogRef)

  useEffect(() => {
    if (!open) return
    const focusTimer = window.setTimeout(() => descriptionRef.current?.focus(), 80)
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
    const input: FinancialTransactionInput = {
      description: String(data.get('description') ?? '').trim(),
      type,
      amountCents: Math.round(Number(data.get('amount') ?? 0) * 100),
      date: String(data.get('date') ?? ''),
      status: String(data.get('status') ?? 'planned') as FinancialTransactionInput['status'],
      account: String(data.get('account') ?? '').trim(),
      category: String(data.get('category') ?? '').trim(),
      matterId: String(data.get('matterId') ?? '')
    }

    setPending(true)
    setError(null)
    try {
      if (transaction && onUpdate) {
        await onUpdate(transaction.id, input)
      } else {
        await onCreate(input)
      }
      formRef.current?.reset()
      setType('income')
      onClose()
    } catch {
      setError('Não foi possível salvar o lançamento. Revise valor, data e campos obrigatórios.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !pending && onClose()}>
      <aside ref={dialogRef} className="contact-drawer" role="dialog" aria-modal="true" aria-labelledby="financial-transaction-title" tabIndex={-1}>
        <header className="contact-drawer__header">
          <div><span className="eyebrow">Controle financeiro</span><h2 id="financial-transaction-title">{isEditing ? 'Editar lançamento' : 'Novo lançamento'}</h2><p>{isEditing ? 'Atualize os valores e o vínculo do lançamento.' : 'Registre receitas e despesas com vínculo opcional ao processo.'}</p></div>
          <button type="button" className="icon-button" onClick={onClose} disabled={pending} aria-label="Fechar novo lançamento"><X size={19} /></button>
        </header>

        <form ref={formRef} className="contact-form" onSubmit={(event) => void submit(event)}>
          <fieldset className="kind-selector">
            <legend>Tipo de lançamento</legend>
            <label className={type === 'income' ? 'is-selected' : ''}>
              <input type="radio" name="type" checked={type === 'income'} onChange={() => setType('income')} />
              <ArrowDownLeft size={18} /> Receita
            </label>
            <label className={type === 'expense' ? 'is-selected' : ''}>
              <input type="radio" name="type" checked={type === 'expense'} onChange={() => setType('expense')} />
              <ArrowUpRight size={18} /> Despesa
            </label>
          </fieldset>

          <label className="field field--full"><span>Descrição</span><input ref={descriptionRef} name="description" required minLength={3} maxLength={180} defaultValue={transaction?.description ?? ''} placeholder="Ex.: Honorários de consultoria" /></label>

          <div className="field-row">
            <label className="field"><span>Valor (R$)</span><input type="number" name="amount" required min="0.01" step="0.01" inputMode="decimal" defaultValue={transaction ? (transaction.amountCents / 100).toFixed(2) : ''} placeholder="0,00" /></label>
            <label className="field"><span>Data</span><input type="date" name="date" required defaultValue={transaction?.date ?? referenceDate} /></label>
          </div>

          <div className="field-row">
            <label className="field"><span>Situação</span><select name="status" required defaultValue={transaction?.status ?? 'paid'}><option value="paid">Pago</option><option value="planned">Previsto</option><option value="overdue">Em atraso</option></select></label>
            <label className="field"><span>Conta</span><select name="account" required defaultValue={transaction?.account ?? 'Conta principal'}><option>Conta principal</option><option>Caixa</option><option>Conta de despesas</option></select></label>
          </div>

          <label className="field field--full"><span>Categoria</span><input name="category" required minLength={2} maxLength={100} defaultValue={transaction?.category ?? ''} placeholder={type === 'income' ? 'Ex.: Honorários' : 'Ex.: Custas'} /></label>

          <label className="field field--full"><span>Processo (opcional)</span><select name="matterId" defaultValue={transaction?.matterId ?? ''}><option value="">Sem vínculo processual</option>{matters.map((matter) => <option key={matter.id} value={matter.id}>{matter.reference} — {matter.title}</option>)}</select></label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="contact-form__footer">
            <button type="button" className="secondary-button" onClick={onClose} disabled={pending}>Cancelar</button>
            <button type="submit" className="primary-button" disabled={pending}>{pending && <LoaderCircle className="spin" size={16} />}{pending ? 'Salvando…' : isEditing ? 'Salvar alterações' : 'Salvar lançamento'}</button>
          </footer>
        </form>
      </aside>
    </div>
  )
}
