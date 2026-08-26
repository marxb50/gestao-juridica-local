import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Archive, LoaderCircle, ShieldAlert, X } from 'lucide-react'
import { useDialogFocus } from '../lib/useDialogFocus'

interface ResetDataDialogProps {
  open: boolean
  busy: boolean
  onClose: () => void
  onSaveBefore: () => Promise<void>
  onConfirm: (confirmation: 'RESETAR') => Promise<void>
}

export function ResetDataDialog({
  open,
  busy,
  onClose,
  onSaveBefore,
  onConfirm
}: ResetDataDialogProps): React.JSX.Element | null {
  const dialogRef = useRef<HTMLElement>(null)
  const [confirmation, setConfirmation] = useState('')
  useDialogFocus(open, dialogRef)

  useEffect(() => {
    if (!open) setConfirmation('')
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [busy, onClose, open])

  if (!open) return null
  const canReset = confirmation === 'RESETAR' && !busy

  return (
    <div className="settings-confirm-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose()
    }}>
      <section
        ref={dialogRef}
        className="settings-confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-data-title"
        aria-busy={busy}
        tabIndex={-1}
      >
        <header>
          <span className="settings-confirm-dialog__mark"><ShieldAlert size={21} /></span>
          <div>
            <span className="eyebrow">Zona de perigo</span>
            <h3 id="reset-data-title">Resetar todos os dados?</h3>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Fechar confirmação de reset"><X size={18} /></button>
        </header>
        <div className="settings-confirm-dialog__warning">
          <AlertTriangle size={18} />
          <p>Contatos, processos, tarefas, agenda, financeiro e histórico serão apagados deste computador. Essa ação não pode ser desfeita.</p>
        </div>
        <label className="field-label" htmlFor="reset-confirmation">Digite <strong>RESETAR</strong> para confirmar</label>
        <input
          id="reset-confirmation"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          autoComplete="off"
          disabled={busy}
          placeholder="RESETAR"
        />
        <footer>
          <button type="button" className="secondary-button" onClick={() => void onSaveBefore()} disabled={busy}>
            <Archive size={16} /> Salvar dados antes
          </button>
          <button type="button" className="danger-button" onClick={() => void onConfirm('RESETAR')} disabled={!canReset}>
            {busy ? <LoaderCircle className="spin" size={16} /> : <ShieldAlert size={16} />}
            Resetar todos os dados
          </button>
        </footer>
      </section>
    </div>
  )
}
