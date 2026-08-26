import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useDialogFocus } from '../lib/useDialogFocus'

interface DetailDrawerProps {
  open: boolean
  eyebrow: string
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
}

export function DetailDrawer({ open, eyebrow, title, description, onClose, children }: DetailDrawerProps): React.JSX.Element | null {
  const dialogRef = useRef<HTMLElement>(null)
  useDialogFocus(open, dialogRef)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, open])

  if (!open) return null

  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside ref={dialogRef} className="contact-drawer detail-drawer" role="dialog" aria-modal="true" aria-labelledby="detail-drawer-title" tabIndex={-1}>
        <header className="contact-drawer__header">
          <div><span className="eyebrow">{eyebrow}</span><h2 id="detail-drawer-title">{title}</h2>{description && <p>{description}</p>}</div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar detalhes"><X size={19} /></button>
        </header>
        <div className="detail-drawer__body">{children}</div>
      </aside>
    </div>
  )
}
