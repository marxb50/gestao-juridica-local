import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AuditEvent, Matter, Task } from '../../shared/models'
import { ActivitiesPage } from './ActivitiesPage'

const tasks: Task[] = [
  {
    id: 't1',
    title: 'Protocolar manifestação',
    matterId: 'm1',
    ownerId: 'u1',
    dueDate: '2026-08-09',
    dueTime: '14:00',
    kind: 'Protocolo',
    status: 'pending',
    fatal: true,
    priority: 'urgent',
    recurrence: 'weekly',
    seriesId: 't1',
    completedAt: null
  },
  {
    id: 't2',
    title: 'Enviar parecer',
    matterId: null,
    ownerId: 'u1',
    dueDate: '2026-08-08',
    dueTime: null,
    kind: 'Parecer',
    status: 'completed',
    fatal: false,
    priority: 'normal',
    recurrence: 'none',
    seriesId: null,
    completedAt: '2026-08-08T15:00:00.000Z'
  }
]

const matters: Matter[] = [{
  id: 'm1',
  reference: 'MJ-2026-001',
  cnj: null,
  clientId: null,
  title: 'Ação de cobrança',
  area: 'Cível',
  phase: 'Judicial',
  ownerId: 'u1',
  nextDeadline: '2026-08-20',
  status: 'active',
  updatedAt: '2026-08-08'
}]

const auditEvents: AuditEvent[] = [{
  id: 'a1',
  actorId: 'u1',
  entityType: 'task',
  entityId: 't1',
  action: 'created',
  payload: {
    title: 'Protocolar manifestação',
    dueDate: '2026-08-09',
    recurrence: 'weekly',
    sourceTaskId: 't2'
  },
  createdAt: '2026-08-09T12:00:00.000Z'
}]

describe('ActivitiesPage', () => {
  it('shows pending work, recurrence and the append-only history', async () => {
    const onNewTask = vi.fn()
    render(
      <ActivitiesPage
        tasks={tasks}
        matters={matters}
        auditEvents={auditEvents}
        referenceDate="2026-08-10"
        onNewTask={onNewTask}
        onEditTask={vi.fn()}
        onDeleteTask={vi.fn().mockResolvedValue(undefined)}
        onCompleteTask={vi.fn().mockResolvedValue(undefined)}
      />
    )

    expect(screen.getByText('Protocolar manifestação')).toBeInTheDocument()
    expect(screen.getByText('Protocolo · prazo fatal')).toHaveClass('activity-title-cell__meta')
    expect(screen.getByText('Semanal')).toBeInTheDocument()
    expect(screen.queryByText('Enviar parecer')).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Ações' })).toHaveClass('activity-actions-column')
    expect(screen.getByRole('button', { name: 'Concluir tarefa Protocolar manifestação' }).closest('td'))
      .toHaveClass('activity-actions-column')

    await userEvent.click(screen.getByRole('button', { name: 'Histórico' }))
    expect(screen.getByText('Tarefa criada')).toBeInTheDocument()
    expect(screen.getByText('Protocolar manifestação')).toBeInTheDocument()
    expect(screen.getByText('Vencimento: 09 ago. 2026')).toBeInTheDocument()
    expect(screen.getByText('Recorrência: Semanal')).toBeInTheDocument()
    expect(screen.getByText('Origem: conclusão de Enviar parecer')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Nova tarefa' }))
    expect(onNewTask).toHaveBeenCalledTimes(1)
  })
})
