import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, CircleDollarSign, Download, Pencil, Plus, ReceiptText, Trash2, WalletCards } from 'lucide-react'
import type { DashboardMetrics, FinancialTransaction } from '../../shared/models'
import { formatCurrency, formatDate, percentage } from '../lib/format'
import { DetailDrawer } from '../components/DetailDrawer'
import { EmptyState, PageHeader, SegmentedControl, StatusBadge } from '../components/Ui'

interface FinancePageProps {
  transactions: FinancialTransaction[]
  metrics: DashboardMetrics
  onNewTransaction: () => void
  onEditTransaction: (transaction: FinancialTransaction) => void
  onDeleteTransaction: (id: string) => Promise<void>
  onExport: () => void
}

type TransactionFilter = 'all' | 'income' | 'expense'

const statusLabels = {
  planned: 'Previsto',
  paid: 'Pago',
  overdue: 'Em atraso'
}

export function FinancePage({ transactions, metrics, onNewTransaction, onEditTransaction, onDeleteTransaction, onExport }: FinancePageProps): React.JSX.Element {
  const [filter, setFilter] = useState<TransactionFilter>('all')
  const [selectedTransaction, setSelectedTransaction] = useState<FinancialTransaction | null>(null)
  const visibleTransactions = transactions.filter((transaction) => filter === 'all' || transaction.type === filter)
  const cashTotal = metrics.monthIncomeCents - metrics.monthExpenseCents
  const maxAmount = Math.max(...transactions.map((transaction) => transaction.amountCents), 1)
  const categories = useMemo(() => {
    const sums = new Map<string, number>()
    transactions.filter((item) => item.type === 'expense').forEach((transaction) => {
      sums.set(transaction.category, (sums.get(transaction.category) ?? 0) + transaction.amountCents)
    })
    return [...sums.entries()].sort((left, right) => right[1] - left[1]).slice(0, 4)
  }, [transactions])

  return (
    <div className="page finance-page">
      <PageHeader
        eyebrow="Controle e previsibilidade"
        title="Financeiro"
        description="Receitas, despesas e resultado conectados à operação jurídica."
        actions={(
          <>
            <button type="button" className="secondary-button" onClick={onExport}><Download size={16} /> Relatório</button>
            <button type="button" className="primary-button" onClick={onNewTransaction}><Plus size={17} /> Novo lançamento</button>
          </>
        )}
      />

      <section className="finance-metrics reveal" aria-label="Resumo financeiro mensal">
        <article><span className="finance-metric__icon is-income"><ArrowDownLeft size={18} /></span><div><small>Receitas no mês</small><strong>{formatCurrency(metrics.monthIncomeCents)}</strong><span>entradas confirmadas</span></div></article>
        <article><span className="finance-metric__icon is-expense"><ArrowUpRight size={18} /></span><div><small>Despesas no mês</small><strong>{formatCurrency(metrics.monthExpenseCents)}</strong><span>custos registrados</span></div></article>
        <article className="finance-metric--featured"><span className="finance-metric__icon"><CircleDollarSign size={18} /></span><div><small>Resultado do mês</small><strong>{formatCurrency(cashTotal)}</strong><span>{cashTotal >= 0 ? 'saldo positivo' : 'saldo negativo'}</span></div></article>
        <article><span className="finance-metric__icon"><WalletCards size={18} /></span><div><small>Contas a receber</small><strong>{formatCurrency(metrics.receivableCents)}</strong><span>valores previstos</span></div></article>
      </section>

      <div className="finance-layout reveal reveal--delay-1">
        <section className="panel transactions-panel">
          <header className="panel__header">
            <div><span className="eyebrow">Movimentações</span><h2>Últimos lançamentos</h2></div>
            <SegmentedControl label="Filtrar lançamentos" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Todos' }, { value: 'income', label: 'Receitas' }, { value: 'expense', label: 'Despesas' }]} />
          </header>
          {visibleTransactions.length > 0 ? (
            <div className="transaction-list">
              {visibleTransactions.map((transaction) => (
                <article className="transaction-row" key={transaction.id} role="button" tabIndex={0} aria-label={`Abrir lançamento ${transaction.description}`} onClick={() => setSelectedTransaction(transaction)} onKeyDown={(keyboardEvent) => { if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') { keyboardEvent.preventDefault(); setSelectedTransaction(transaction) } }}>
                  <span className={`transaction-row__icon is-${transaction.type}`}>
                    {transaction.type === 'income' ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                  </span>
                  <div><strong>{transaction.description}</strong><small>{transaction.category} · {transaction.account}</small></div>
                  <time>{formatDate(transaction.date, { day: '2-digit', month: 'short' })}</time>
                  <StatusBadge tone={transaction.status === 'paid' ? 'success' : transaction.status === 'overdue' ? 'danger' : 'neutral'}>{statusLabels[transaction.status]}</StatusBadge>
                  <strong className={`transaction-row__amount is-${transaction.type}`}>{transaction.type === 'expense' ? '−' : '+'}{formatCurrency(transaction.amountCents)}</strong>
                </article>
              ))}
            </div>
          ) : <EmptyState title="Sem lançamentos" description="Não há movimentações para este filtro." />}
        </section>

        <aside className="panel expense-panel">
          <header className="panel__header panel__header--compact"><div><span className="eyebrow">Composição</span><h2>Despesas por categoria</h2></div><ReceiptText size={18} /></header>
          <div className="expense-bars">
            {categories.map(([category, value]) => (
              <div className="expense-bar" key={category}>
                <div><span>{category}</span><strong>{formatCurrency(value)}</strong></div>
                <div className="expense-bar__track"><i style={{ width: `${percentage(value, maxAmount)}%` }} /></div>
              </div>
            ))}
            {categories.length === 0 && <EmptyState title="Sem despesas" description="As categorias aparecerão após os lançamentos." />}
          </div>
          <footer className="expense-panel__footer"><span><i /> Valores persistidos localmente</span><strong>{formatCurrency(metrics.monthExpenseCents)}</strong></footer>
        </aside>
      </div>

      <DetailDrawer open={selectedTransaction !== null} eyebrow="Controle financeiro" title={selectedTransaction?.description ?? ''} description={selectedTransaction ? `${formatDate(selectedTransaction.date)} · ${formatCurrency(selectedTransaction.amountCents)}` : undefined} onClose={() => setSelectedTransaction(null)}>
        {selectedTransaction && (
          <>
            <section className="detail-section"><h3>Detalhes do lançamento</h3><div className="detail-list"><div><small>Tipo</small><span>{selectedTransaction.type === 'income' ? 'Receita' : 'Despesa'}</span></div><div><small>Situação</small><span>{statusLabels[selectedTransaction.status]}</span></div><div><small>Categoria</small><span>{selectedTransaction.category}</span></div><div><small>Conta</small><span>{selectedTransaction.account}</span></div></div></section>
            <section className="detail-actions" aria-label="Ações do lançamento">
              <button type="button" className="secondary-button" onClick={() => { onEditTransaction(selectedTransaction); setSelectedTransaction(null) }}><Pencil size={16} /> Editar</button>
              <button type="button" className="danger-button" onClick={() => { setSelectedTransaction(null); void onDeleteTransaction(selectedTransaction.id) }}><Trash2 size={16} /> Excluir</button>
            </section>
          </>
        )}
      </DetailDrawer>
    </div>
  )
}
