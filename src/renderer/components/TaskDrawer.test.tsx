import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TaskDrawer } from './TaskDrawer'

describe('TaskDrawer', () => {
  it('preserves recurrence and fatal deadline when saving fails', async () => {
    const user = userEvent.setup()
    const onCreate = vi.fn().mockRejectedValue(new Error('offline'))

    render(
      <TaskDrawer
        open
        matters={[]}
        currentUserId="u1"
        referenceDate="2026-08-10"
        onClose={vi.fn()}
        onCreate={onCreate}
      />
    )

    const title = screen.getByLabelText('Título da tarefa')
    await user.type(title, 'Protocolar manifestação')
    const recurrence = screen.getByRole('combobox', { name: /Recorrência/ })
    const fatal = screen.getByRole('checkbox', { name: /Prazo fatal/ })
    await user.selectOptions(recurrence, 'weekly')
    await user.click(fatal)
    expect(title).toHaveValue('Protocolar manifestação')
    await user.click(screen.getByRole('button', { name: 'Salvar tarefa' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar a tarefa')
    expect(recurrence).toHaveValue('weekly')
    expect(fatal).toBeChecked()
  })
})
