import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
  ContactRound,
  KanbanSquare,
  LayoutDashboard,
  ListTodo,
  Scale,
  WalletCards
} from 'lucide-react'

export type Area = 'dashboard' | 'activities' | 'crm' | 'matters' | 'contacts' | 'calendar' | 'finance'

export interface NavigationItem {
  id: Area
  label: string
  icon: LucideIcon
}

export const navigationItems: NavigationItem[] = [
  { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
  { id: 'activities', label: 'Atividades', icon: ListTodo },
  { id: 'crm', label: 'CRM', icon: KanbanSquare },
  { id: 'matters', label: 'Processos', icon: Scale },
  { id: 'contacts', label: 'Contatos', icon: ContactRound },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'finance', label: 'Financeiro', icon: WalletCards }
]
