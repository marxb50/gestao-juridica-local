import { Bell, Command, Moon, Plus, Search, Sun } from 'lucide-react'
import type { Theme, User } from '../../shared/models'
import type { Area } from '../navigation'
import { navigationItems } from '../navigation'
import { Avatar } from './Ui'

interface TopbarProps {
  area: Area
  officeName: string
  currentUser: User
  theme: Theme
  onThemeChange: (theme: Theme) => void
  onSearch: () => void
  onNewContact: () => void
  onNotifications: () => void
}

export function Topbar({
  area,
  officeName,
  currentUser,
  theme,
  onThemeChange,
  onSearch,
  onNewContact,
  onNotifications
}: TopbarProps): React.JSX.Element {
  const currentArea = navigationItems.find((item) => item.id === area)?.label ?? 'Painel'

  return (
    <header className="topbar">
      <div className="topbar__context">
        <span>{officeName}</span>
        <i aria-hidden="true" />
        <strong>{currentArea}</strong>
      </div>

      <button type="button" className="search-trigger" onClick={onSearch}>
        <Search size={17} aria-hidden="true" />
        <span>Buscar no escritório</span>
        <kbd><Command size={12} aria-hidden="true" /> K</kbd>
      </button>

      <div className="topbar__actions">
        <span className="sync-state"><i />Local</span>
        <button
          type="button"
          className="icon-button"
          onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
          aria-label={theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'}
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        <button type="button" className="icon-button notification-button" onClick={onNotifications} aria-label="Notificações">
          <Bell size={18} />
          <i aria-hidden="true" />
        </button>
        <button type="button" className="primary-button topbar__create" onClick={onNewContact}>
          <Plus size={17} aria-hidden="true" />
          <span>Novo contato</span>
        </button>
        <span className="topbar__divider" aria-hidden="true" />
        <Avatar name={currentUser.name} initials={currentUser.initials} color={currentUser.color} />
      </div>
    </header>
  )
}
