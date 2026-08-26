import { CircleHelp, PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react'
import { navigationItems, type Area } from '../navigation'
import { BrandMark } from './BrandMark'

interface SidebarProps {
  activeArea: Area
  collapsed: boolean
  onNavigate: (area: Area) => void
  onToggle: () => void
  onSettings: () => void
  onHelp: () => void
}

export function Sidebar({ activeArea, collapsed, onNavigate, onToggle, onSettings, onHelp }: SidebarProps): React.JSX.Element {
  return (
    <aside className={`sidebar${collapsed ? ' sidebar--collapsed' : ''}`}>
      <div className="sidebar__brand-row">
        <BrandMark compact={collapsed} />
        <button
          type="button"
          className="icon-button sidebar__toggle"
          onClick={onToggle}
          aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      <nav className="sidebar__nav" aria-label="Navegação principal">
        <span className="sidebar__section-label">Escritório</span>
        {navigationItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              type="button"
              key={item.id}
              className={`sidebar__nav-item${activeArea === item.id ? ' is-active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-label={item.label}
              aria-current={activeArea === item.id ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="sidebar__footer">
        <button type="button" className="sidebar__nav-item" onClick={onSettings} aria-label="Configurações" title={collapsed ? 'Configurações' : undefined}>
          <Settings size={19} strokeWidth={1.8} aria-hidden="true" />
          <span>Configurações</span>
        </button>
        <button type="button" className="sidebar__nav-item" onClick={onHelp} aria-label="Ajuda e suporte" title={collapsed ? 'Ajuda e suporte' : undefined}>
          <CircleHelp size={19} strokeWidth={1.8} aria-hidden="true" />
          <span>Ajuda e suporte</span>
        </button>
        {!collapsed && <small className="sidebar__local-note">Dados protegidos neste computador</small>}
      </div>
    </aside>
  )
}
