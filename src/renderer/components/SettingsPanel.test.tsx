import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SettingsPanel } from './SettingsPanel'

function renderPanel(): {
  onSaveData: ReturnType<typeof vi.fn>
  onRestoreData: ReturnType<typeof vi.fn>
  onResetData: ReturnType<typeof vi.fn>
} {
  const callbacks = {
    onSaveData: vi.fn().mockResolvedValue(undefined),
    onRestoreData: vi.fn().mockResolvedValue(undefined),
    onResetData: vi.fn().mockResolvedValue(undefined)
  }
  render(
    <SettingsPanel
      theme="light"
      onThemeChange={vi.fn()}
      onModalStateChange={vi.fn()}
      {...callbacks}
    />
  )
  return callbacks
}

describe('SettingsPanel', () => {
  it('offers only local appearance and data controls', () => {
    renderPanel()

    expect(screen.getByRole('heading', { name: 'Aparência' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Dados do programa' })).toBeVisible()
    expect(screen.queryByText(/integrações externas/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('offers backup and restoration through explicit data actions', async () => {
    const user = userEvent.setup()
    const { onSaveData, onRestoreData } = renderPanel()

    await user.click(screen.getByRole('button', { name: 'Salvar dados' }))
    await user.click(screen.getByRole('button', { name: 'Anexar programa antigo' }))

    expect(onSaveData).toHaveBeenCalledOnce()
    expect(onRestoreData).toHaveBeenCalledOnce()
  })

  it('requires RESETAR before enabling the destructive action', async () => {
    const user = userEvent.setup()
    const { onResetData } = renderPanel()

    await user.click(screen.getByRole('button', { name: 'Resetar tudo' }))
    const confirmButton = screen.getByRole('button', { name: 'Resetar todos os dados' })
    expect(confirmButton).toBeDisabled()
    await user.type(screen.getByLabelText('Digite RESETAR para confirmar'), 'resetar')
    expect(confirmButton).toBeDisabled()
    await user.clear(screen.getByLabelText('Digite RESETAR para confirmar'))
    await user.type(screen.getByLabelText('Digite RESETAR para confirmar'), 'RESETAR')
    expect(confirmButton).toBeEnabled()
    await user.click(confirmButton)

    expect(onResetData).toHaveBeenCalledWith('RESETAR')
  })
})
