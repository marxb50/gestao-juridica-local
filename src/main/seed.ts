import type {
  CalendarEvent,
  Contact,
  FinancialTransaction,
  Matter,
  Opportunity,
  Task,
  User
} from '../shared/models'

export const demoDate = '2026-08-10'

export const demoUsers: User[] = [
  { id: 'usr-marina', name: 'Equipe Demo', initials: 'ED', role: 'manager', color: '#126b5f' }
]

const contactDefaults = {
  email: '',
  phone: '(11) 5555-0100',
  origin: 'Indicação',
  ownerId: 'usr-marina',
  notes: '',
  tags: ['Cliente'],
  activeMatters: 0,
  lastInteraction: '2026-08-07',
  createdAt: '2026-01-15T12:00:00.000Z'
} satisfies Omit<Contact, 'id' | 'name' | 'kind'>

export const demoContacts: Contact[] = [
  {
    ...contactDefaults,
    id: 'contact-orbe',
    name: 'Orbe Café Comércio Ltda.',
    kind: 'company',
    email: 'juridico.orbe@example.com',
    phone: '(11) 5555-0101',
    activeMatters: 1,
    lastInteraction: '2026-08-08'
  },
  {
    ...contactDefaults,
    id: 'contact-ipe',
    name: 'Condomínio Ipê Azul',
    kind: 'company',
    email: 'sindico.ipe@example.com',
    phone: '(11) 5555-0102',
    ownerId: 'usr-marina',
    activeMatters: 1,
    lastInteraction: '2026-08-06'
  },
  {
    ...contactDefaults,
    id: 'contact-vale',
    name: 'Instituto Vale Sereno',
    kind: 'company',
    email: 'diretoria.vale@example.com',
    phone: '(11) 5555-0103',
    activeMatters: 1
  },
  {
    ...contactDefaults,
    id: 'contact-iris',
    name: 'Íris Monteiro',
    kind: 'person',
    email: 'iris.monteiro@example.com',
    phone: '(11) 95555-0104',
    ownerId: 'usr-marina',
    activeMatters: 1,
    lastInteraction: '2026-08-05'
  },
  {
    ...contactDefaults,
    id: 'contact-nuvem',
    name: 'Nuvem Norte Tecnologia',
    kind: 'company',
    email: 'contato.nuvem@example.com',
    tags: ['Lead'],
    origin: 'Evento',
    lastInteraction: '2026-08-03'
  },
  {
    ...contactDefaults,
    id: 'contact-campo',
    name: 'Campo Dourado Alimentos',
    kind: 'company',
    email: 'campo.dourado@example.com',
    tags: ['Lead'],
    origin: 'Site'
  },
  {
    ...contactDefaults,
    id: 'contact-passo',
    name: 'Rede Passo Leve',
    kind: 'company',
    email: 'passo.leve@example.com',
    tags: ['Lead'],
    ownerId: 'usr-marina',
    origin: 'Indicação'
  },
  {
    ...contactDefaults,
    id: 'contact-lua',
    name: 'Cooperativa Lua Nova',
    kind: 'company',
    email: 'lua.nova@example.com',
    tags: ['Lead'],
    origin: 'Evento'
  },
  {
    ...contactDefaults,
    id: 'contact-vertice',
    name: 'Vértice Studio',
    kind: 'company',
    email: 'vertice@example.com',
    tags: ['Lead'],
    ownerId: 'usr-marina',
    activeMatters: 1
  },
  {
    ...contactDefaults,
    id: 'contact-rota',
    name: 'Rota Mansa Logística',
    kind: 'company',
    email: 'rota.mansa@example.com',
    tags: ['Lead'],
    origin: 'Parceiro'
  },
  {
    ...contactDefaults,
    id: 'contact-farol',
    name: 'Farol Vivo Educação',
    kind: 'company',
    email: 'farol.vivo@example.com',
    tags: ['Lead'],
    ownerId: 'usr-marina',
    origin: 'Site'
  },
  {
    ...contactDefaults,
    id: 'contact-atelie',
    name: 'Ateliê Rua Sete',
    kind: 'company',
    email: 'atelie.rua7@example.com',
    tags: ['Lead'],
    origin: 'Rede profissional'
  },
  {
    ...contactDefaults,
    id: 'contact-lumen',
    name: 'Lúmen Comercial',
    kind: 'company',
    email: 'lumen@example.com',
    tags: ['Lead'],
    ownerId: 'usr-marina',
    origin: 'Site'
  },
  {
    ...contactDefaults,
    id: 'contact-ponto',
    name: 'Ponto Verde Eventos',
    kind: 'company',
    email: 'ponto.verde@example.com',
    tags: ['Lead'],
    origin: 'Evento'
  }
]

export const demoMatters: Matter[] = [
  {
    id: 'matter-orbe',
    reference: 'MJ-2026-0042',
    cnj: null,
    clientId: 'contact-orbe',
    title: 'Revisão contratual de fornecimento',
    area: 'Empresarial',
    phase: 'Consultoria',
    ownerId: 'usr-marina',
    nextDeadline: '2026-08-10',
    status: 'active',
    updatedAt: '2026-08-08'
  },
  {
    id: 'matter-ipe',
    reference: 'MJ-2026-0039',
    cnj: '1008421-16.2026.8.26.0100',
    clientId: 'contact-ipe',
    title: 'Cobrança de cotas condominiais',
    area: 'Cível',
    phase: 'Judicial',
    ownerId: 'usr-marina',
    nextDeadline: '2026-08-10',
    status: 'active',
    updatedAt: '2026-08-09'
  },
  {
    id: 'matter-vale',
    reference: 'MJ-2026-0035',
    cnj: '5003198-42.2026.4.03.6100',
    clientId: 'contact-vale',
    title: 'Defesa em procedimento tributário',
    area: 'Tributário',
    phase: 'Administrativo',
    ownerId: 'usr-marina',
    nextDeadline: '2026-08-11',
    status: 'active',
    updatedAt: '2026-08-07'
  },
  {
    id: 'matter-iris',
    reference: 'MJ-2026-0028',
    cnj: null,
    clientId: 'contact-iris',
    title: 'Planejamento previdenciário',
    area: 'Previdenciário',
    phase: 'Consultoria',
    ownerId: 'usr-marina',
    nextDeadline: '2026-08-14',
    status: 'active',
    updatedAt: '2026-08-05'
  },
  {
    id: 'matter-vertice',
    reference: 'MJ-2026-0019',
    cnj: null,
    clientId: 'contact-vertice',
    title: 'Registro e cessão de marca',
    area: 'Propriedade intelectual',
    phase: 'Encerramento',
    ownerId: 'usr-marina',
    nextDeadline: null,
    status: 'closing',
    updatedAt: '2026-08-01'
  },
  {
    id: 'matter-arquivo',
    reference: 'MJ-2025-0084',
    cnj: '1024091-25.2025.8.26.0100',
    clientId: 'contact-orbe',
    title: 'Ação de obrigação de fazer',
    area: 'Cível',
    phase: 'Arquivamento',
    ownerId: 'usr-marina',
    nextDeadline: null,
    status: 'archived',
    updatedAt: '2026-07-20'
  }
]

export const demoTasks: Task[] = [
  { id: 'task-orbe-review', title: 'Revisar minuta da Orbe', matterId: 'matter-orbe', ownerId: 'usr-marina', dueDate: demoDate, dueTime: '10:00', kind: 'Revisão', status: 'pending', fatal: false, priority: 'important', recurrence: 'none', seriesId: null, completedAt: null },
  { id: 'task-nuvem-followup', title: 'Follow-up da Nuvem Norte', matterId: null, ownerId: 'usr-marina', dueDate: demoDate, dueTime: '14:30', kind: 'Relacionamento', status: 'pending', fatal: false, priority: 'normal', recurrence: 'none', seriesId: null, completedAt: null },
  { id: 'task-ipe-file', title: 'Protocolar manifestação do Ipê Azul', matterId: 'matter-ipe', ownerId: 'usr-marina', dueDate: demoDate, dueTime: '16:00', kind: 'Protocolo', status: 'pending', fatal: true, priority: 'urgent', recurrence: 'none', seriesId: null, completedAt: null },
  { id: 'task-vale-docs', title: 'Conferir documentos do Vale Sereno', matterId: 'matter-vale', ownerId: 'usr-marina', dueDate: demoDate, dueTime: '17:15', kind: 'Conferência', status: 'pending', fatal: false, priority: 'normal', recurrence: 'none', seriesId: null, completedAt: null },
  { id: 'task-overdue-1', title: 'Retornar cliente sobre custas', matterId: 'matter-ipe', ownerId: 'usr-marina', dueDate: '2026-08-07', dueTime: '11:00', kind: 'Contato', status: 'pending', fatal: false, priority: 'important', recurrence: 'none', seriesId: null, completedAt: null },
  { id: 'task-overdue-2', title: 'Validar procuração recebida', matterId: 'matter-vale', ownerId: 'usr-marina', dueDate: '2026-08-08', dueTime: '15:00', kind: 'Conferência', status: 'pending', fatal: false, priority: 'normal', recurrence: 'none', seriesId: null, completedAt: null },
  { id: 'task-overdue-3', title: 'Atualizar histórico previdenciário', matterId: 'matter-iris', ownerId: 'usr-marina', dueDate: '2026-08-09', dueTime: null, kind: 'Análise', status: 'pending', fatal: false, priority: 'normal', recurrence: 'none', seriesId: null, completedAt: null },
  { id: 'task-done-1', title: 'Enviar parecer preliminar', matterId: 'matter-orbe', ownerId: 'usr-marina', dueDate: demoDate, dueTime: '08:00', kind: 'Parecer', status: 'completed', fatal: false, priority: 'normal', recurrence: 'none', seriesId: null, completedAt: '2026-08-10T11:10:00.000Z' }
]

export const demoOpportunities: Opportunity[] = [
  { id: 'opp-atelie', clientName: 'Ateliê Rua Sete', area: 'Contratos', valueCents: 750_000, stage: 'inbox', ownerId: 'usr-marina', lastInteraction: '2026-08-09', staleDays: 1 },
  { id: 'opp-lumen', clientName: 'Lúmen Comercial', area: 'Societário', valueCents: 980_000, stage: 'inbox', ownerId: 'usr-marina', lastInteraction: '2026-08-08', staleDays: 2 },
  { id: 'opp-ponto', clientName: 'Ponto Verde Eventos', area: 'Trabalhista', valueCents: 1_060_000, stage: 'inbox', ownerId: 'usr-marina', lastInteraction: '2026-08-02', staleDays: 8 },
  { id: 'opp-nuvem', clientName: 'Nuvem Norte Tecnologia', area: 'Proteção de dados', valueCents: 1_400_000, stage: 'diagnosis', ownerId: 'usr-marina', lastInteraction: '2026-08-07', staleDays: 3 },
  { id: 'opp-campo', clientName: 'Campo Dourado Alimentos', area: 'Tributário', valueCents: 1_600_000, stage: 'diagnosis', ownerId: 'usr-marina', lastInteraction: '2026-08-06', staleDays: 4 },
  { id: 'opp-passo', clientName: 'Rede Passo Leve', area: 'Franquias', valueCents: 1_200_000, stage: 'diagnosis', ownerId: 'usr-marina', lastInteraction: '2026-08-01', staleDays: 9 },
  { id: 'opp-lua', clientName: 'Cooperativa Lua Nova', area: 'Governança', valueCents: 2_800_000, stage: 'proposal', ownerId: 'usr-marina', lastInteraction: '2026-08-08', staleDays: 2 },
  { id: 'opp-vertice', clientName: 'Vértice Studio', area: 'Marcas', valueCents: 2_800_000, stage: 'proposal', ownerId: 'usr-marina', lastInteraction: '2026-08-07', staleDays: 3 },
  { id: 'opp-rota', clientName: 'Rota Mansa Logística', area: 'Contencioso', valueCents: 2_200_000, stage: 'closing', ownerId: 'usr-marina', lastInteraction: '2026-08-09', staleDays: 1 },
  { id: 'opp-farol', clientName: 'Farol Vivo Educação', area: 'Trabalhista', valueCents: 2_400_000, stage: 'closing', ownerId: 'usr-marina', lastInteraction: '2026-08-08', staleDays: 2 }
]

export const demoCalendarEvents: CalendarEvent[] = [
  { id: 'event-1', title: 'Alinhamento com Orbe Café', date: '2026-08-10', startTime: '09:00', endTime: '09:45', type: 'commitment', status: 'pending', ownerId: 'usr-marina', matterId: 'matter-orbe' },
  { id: 'event-2', title: 'Protocolo — Ipê Azul', date: '2026-08-10', startTime: '16:00', endTime: '16:30', type: 'deadline', status: 'pending', ownerId: 'usr-marina', matterId: 'matter-ipe' },
  { id: 'event-3', title: 'Reunião fiscal — Vale Sereno', date: '2026-08-11', startTime: '11:00', endTime: '12:00', type: 'commitment', status: 'pending', ownerId: 'usr-marina', matterId: 'matter-vale' },
  { id: 'event-4', title: 'Entrevista previdenciária — Íris', date: '2026-08-12', startTime: '14:00', endTime: '15:00', type: 'commitment', status: 'pending', ownerId: 'usr-marina', matterId: 'matter-iris' },
  { id: 'event-5', title: 'Revisão da proposta Lua Nova', date: '2026-08-13', startTime: '10:30', endTime: '11:15', type: 'task', status: 'pending', ownerId: 'usr-marina', matterId: null },
  { id: 'event-6', title: 'Retrospectiva semanal', date: '2026-08-14', startTime: '17:00', endTime: '18:00', type: 'commitment', status: 'completed', ownerId: 'usr-marina', matterId: null }
]

export const demoTransactions: FinancialTransaction[] = [
  { id: 'txn-vale', description: 'Honorários — Vale Sereno', type: 'income', amountCents: 750_000, date: '2026-08-03', status: 'paid', account: 'Conta principal', category: 'Honorários', matterId: 'matter-vale' },
  { id: 'txn-ipe', description: 'Honorários — Ipê Azul', type: 'income', amountCents: 320_000, date: '2026-08-05', status: 'paid', account: 'Conta principal', category: 'Honorários', matterId: 'matter-ipe' },
  { id: 'txn-orbe', description: 'Consultoria — Orbe Café', type: 'income', amountCents: 480_000, date: '2026-08-07', status: 'paid', account: 'Conta principal', category: 'Consultoria', matterId: 'matter-orbe' },
  { id: 'txn-rent', description: 'Aluguel do escritório', type: 'expense', amountCents: 420_000, date: '2026-08-02', status: 'paid', account: 'Conta principal', category: 'Estrutura', matterId: null },
  { id: 'txn-legal', description: 'Base de pesquisa jurídica', type: 'expense', amountCents: 128_000, date: '2026-08-04', status: 'paid', account: 'Cartão corporativo', category: 'Software', matterId: null },
  { id: 'txn-tax', description: 'Tributos do período', type: 'expense', amountCents: 215_000, date: '2026-08-06', status: 'paid', account: 'Conta principal', category: 'Tributos', matterId: null },
  { id: 'txn-tel', description: 'Telefonia e internet', type: 'expense', amountCents: 21_000, date: '2026-08-08', status: 'paid', account: 'Cartão corporativo', category: 'Comunicação', matterId: null },
  { id: 'txn-rec-1', description: 'Parcela contratual — Rota Mansa', type: 'income', amountCents: 1_200_000, date: '2026-08-18', status: 'planned', account: 'Conta principal', category: 'Honorários', matterId: null },
  { id: 'txn-rec-2', description: 'Consultoria — Lua Nova', type: 'income', amountCents: 800_000, date: '2026-08-22', status: 'planned', account: 'Conta principal', category: 'Consultoria', matterId: null },
  { id: 'txn-rec-3', description: 'Êxito — Vértice Studio', type: 'income', amountCents: 480_000, date: '2026-08-28', status: 'planned', account: 'Conta principal', category: 'Êxito', matterId: 'matter-vertice' }
]
