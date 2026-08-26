import { useEffect, useState } from 'react'
import {
  Archive,
  DatabaseBackup,
  LoaderCircle,
  Palette,
  RotateCcw,
  Upload
} from 'lucide-react'
import type { Theme } from '../../shared/models'
import { ResetDataDialog } from './ResetDataDialog'

interface SettingsPanelProps {
  theme: Theme
  onThemeChange: (theme: Theme) => void
  onSaveData: () => Promise<void>
  onRestoreData: () => Promise<void>
  onResetData: (confirmation: 'RESETAR') => Promise<void>
  onModalStateChange: (open: boolean) => void
}

export function SettingsPanel({
  theme,
  onThemeChange,
  onSaveData,
  onRestoreData,
  onResetData,
  onModalStateChange
}: SettingsPanelProps): React.JSX.Element {
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)

  useEffect(() => onModalStateChange(resetOpen), [onModalStateChange, resetOpen])

  const run = async (name: string, action: () => Promise<void>): Promise<void> => {
    if (busyAction) return
    setBusyAction(name)
    try {
      await action()
    } finally {
      setBusyAction(null)
    }
  }

  const confirmReset = async (confirmation: 'RESETAR'): Promise<void> => {
    await run('reset', async () => onResetData(confirmation))
    setResetOpen(false)
  }

  const busy = busyAction !== null

  return (
    <>
      <section className="utility-section settings-section" aria-label="Aparência">
        <header><Palette size={17} /><div><h3>Aparência</h3><small>Preferência salva neste computador</small></div></header>
        <div className="theme-choices"><button type="button" className={theme === 'light' ? 'is-active' : ''} onClick={() => onThemeChange('light')} aria-pressed={theme === 'light'}>Tema claro</button><button type="button" className={theme === 'dark' ? 'is-active' : ''} onClick={() => onThemeChange('dark')} aria-pressed={theme === 'dark'}>Tema escuro</button></div>
      </section>

      <section className="utility-section settings-section data-vault" aria-label="Dados do programa" aria-busy={busy}>
        <header><DatabaseBackup size={17} /><div><h3>Dados do programa</h3><small>Backup portátil para atualizar ou trocar de computador</small></div></header>
        <div className="data-vault__summary"><Archive size={19} /><p><strong>Seus registros ficam fora do executável.</strong><span>Salve um arquivo `.jurislocal` e depois use “Anexar programa antigo”. Todo o fluxo permanece neste computador.</span></p></div>
        <div className="data-vault__actions">
          <button type="button" className="primary-button" onClick={() => void run('backup', onSaveData)} disabled={busy}>{busyAction === 'backup' ? <LoaderCircle className="spin" size={16} /> : <Archive size={16} />} Salvar dados</button>
          <button type="button" className="secondary-button" onClick={() => void run('restore', onRestoreData)} disabled={busy}>{busyAction === 'restore' ? <LoaderCircle className="spin" size={16} /> : <Upload size={16} />} Anexar programa antigo</button>
        </div>
        <small className="data-vault__hint">Escolha o arquivo criado por “Salvar dados”; não selecione o executável.</small>
      </section>

      <section className="utility-section settings-section danger-zone" aria-label="Zona de perigo">
        <header><RotateCcw size={17} /><div><h3>Zona de perigo</h3><small>Apaga definitivamente todos os dados locais</small></div></header>
        <button type="button" className="danger-button danger-button--quiet" onClick={() => setResetOpen(true)} disabled={busy}><RotateCcw size={16} /> Resetar tudo</button>
      </section>

      <ResetDataDialog
        open={resetOpen}
        busy={busyAction === 'reset' || busyAction === 'backup-before-reset'}
        onClose={() => setResetOpen(false)}
        onSaveBefore={() => run('backup-before-reset', onSaveData)}
        onConfirm={confirmReset}
      />
    </>
  )
}
