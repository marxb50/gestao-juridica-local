import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'
import { getInitials } from '../lib/format'

interface AvatarProps {
  name: string
  initials?: string
  color?: string
  size?: 'small' | 'medium'
}

export function Avatar({ name, initials, color = '#216c62', size = 'medium' }: AvatarProps): React.JSX.Element {
  return (
    <span
      className={`avatar avatar--${size}`}
      style={{ '--avatar-color': color } as React.CSSProperties}
      title={name}
      aria-label={name}
    >
      {initials ?? getInitials(name)}
    </span>
  )
}

interface StatusBadgeProps {
  tone?: 'neutral' | 'warning' | 'danger' | 'success' | 'accent'
  children: ReactNode
}

export function StatusBadge({ tone = 'neutral', children }: StatusBadgeProps): React.JSX.Element {
  return <span className={`status-badge status-badge--${tone}`}>{children}</span>
}

interface EmptyStateProps {
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps): React.JSX.Element {
  return (
    <div className="empty-state">
      <span className="empty-state__icon"><Inbox size={22} aria-hidden="true" /></span>
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  )
}

interface PageHeaderProps {
  eyebrow: string
  title: string
  description: string
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps): React.JSX.Element {
  return (
    <header className="page-header">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  )
}

interface SegmentedControlProps<T extends string> {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
}

export function SegmentedControl<T extends string>({ label, value, options, onChange }: SegmentedControlProps<T>): React.JSX.Element {
  return (
    <div className="segmented-control" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          className={option.value === value ? 'is-active' : ''}
          type="button"
          key={option.value}
          onClick={() => onChange(option.value)}
          aria-pressed={option.value === value}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
