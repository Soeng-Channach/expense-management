import { Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { ChevronRight, PieChart, Plus } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { MonthlyTrendChart } from '@/components/charts/MonthlyTrendChart';
import { CategoryBreakdownList } from '@/components/CategoryBreakdownList';
import { TransactionList } from '@/components/transactions/TransactionList';
import { EmptyState } from '@/components/ui/EmptyState';
import { BudgetProgressCard } from '@/components/budget/BudgetProgressCard';
import { CategoryBudgetRow } from '@/components/budget/CategoryBudgetRow';
import { BackupReminder } from '@/components/BackupReminder';
import { useStats } from '@/hooks/useStats';
import { useMonthBudgets } from '@/hooks/useBudgets';
import { useRecentTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useMoney } from '@/hooks/useMoney';
import { useToday } from '@/hooks/useToday';
import { useTransactionModal } from '@/context/TransactionModalContext';
import { formatCurrency, formatCurrencyShort, formatPercent } from '@/lib/format';
import { cn } from '@/lib/cn';

const cardLink =
  'flex items-center rounded-lg text-sm font-semibold text-brand-700 hover:text-brand-900 dark:text-brand-300 dark:hover:text-brand-200';

export function Dashboard() {
  const today = useToday();
  const stats = useStats(6);
  const budgets = useMonthBudgets(today.slice(0, 7));
  const recent = useRecentTransactions(5);
  const { lookup } = useCategories();
  const { currency } = useMoney();
  const { openAdd } = useTransactionModal();

  // With spending but no income yet this month, the bar is simply full.
  const spentShare =
    stats.monthlyIncome > 0
      ? (stats.monthlyExpense / stats.monthlyIncome) * 100
      : stats.monthlyExpense > 0
        ? 100
        : 0;
  const balanceText = formatCurrency(stats.balance, currency);
  const hasBudget = budgets.overall.amount > 0 || budgets.categories.length > 0;

  return (
    <div className="space-y-5">
      {/* Balance panel */}
      <section className="rounded-3xl bg-brand-900 p-6 text-white dark:bg-brand-950 dark:ring-1 dark:ring-border sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:items-end">
          <div>
            <p className="text-sm font-medium text-brand-200">Balance</p>
            <p
              className={cn(
                'figure mt-1 font-bold',
                // Long riel balances get a smaller size instead of wrapping.
                balanceText.length > 9 ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl'
              )}
            >
              {balanceText}
            </p>
            <p className="mt-3 text-sm text-brand-200">
              {!stats.hasData
                ? 'Add your income and expenses to see where you stand.'
                : stats.totalIncome > 0 && stats.balance >= 0
                  ? `You have kept ${formatPercent(stats.savingsRate)} of everything you earned.`
                  : stats.totalIncome > 0
                    ? 'You have spent more than you earned so far.'
                    : 'Only spending is recorded so far. Add your income to see what is left.'}
            </p>
          </div>

          <div>
            <p className="text-sm font-medium text-brand-200">
              {format(parseISO(today), 'MMMM')}
            </p>
            <dl className="mt-2 space-y-1.5">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-brand-100">Money in</dt>
                <dd className="figure text-lg">
                  {formatCurrency(stats.monthlyIncome, currency)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-brand-100">Money out</dt>
                <dd className="figure text-lg text-accent-300">
                  {formatCurrency(stats.monthlyExpense, currency)}
                </dd>
              </div>
            </dl>
            {/* How much of this month's income is already spent. */}
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-white/15"
              role="img"
              aria-label={`${Math.round(spentShare)}% of this month's income spent`}
            >
              <div
                className="h-full rounded-full bg-accent-400 transition-all duration-500"
                style={{ width: `${Math.min(spentShare, 100)}%` }}
              />
            </div>
            {(stats.monthlyIncome > 0 || stats.monthlyExpense > 0) && (
              <p className="mt-2 text-xs text-brand-200">
                {stats.monthlyIncome > 0
                  ? `${formatPercent(spentShare)} of this month's income is spent.`
                  : 'No income recorded this month yet.'}
              </p>
            )}
          </div>
        </div>
      </section>

      <BackupReminder />

      {!stats.hasData ? (
        <Card>
          <EmptyState
            icon={PieChart}
            title="Nothing recorded yet"
            description="Record what you spend and earn, in dollars or riel. Your totals and charts build from there."
            action={
              <Button onClick={() => openAdd()}>
                <Plus className="h-4 w-4" /> Add your first transaction
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* All-time figures: one strip, not three boxes */}
          <dl className="card grid grid-cols-3 divide-x divide-border/70">
            {[
              { label: 'Total earned', value: formatCurrencyShort(stats.totalIncome, currency), cls: 'text-income' },
              { label: 'Total spent', value: formatCurrencyShort(stats.totalExpense, currency), cls: 'text-content' },
              { label: 'Left this month', value: formatCurrencyShort(stats.monthlySavings, currency), cls: stats.monthlySavings < 0 ? 'text-expense' : 'text-content' },
            ].map((item) => (
              <div key={item.label} className="px-3 py-4 text-center sm:px-5 sm:text-left">
                <dt className="text-xs text-content-muted sm:text-sm">{item.label}</dt>
                <dd className={`figure mt-1 text-lg sm:text-2xl ${item.cls}`}>{item.value}</dd>
              </div>
            ))}
          </dl>

          {hasBudget && (
            <Card>
              <CardHeader
                title="This month's budget"
                action={
                  <Link to="/budget" className={cardLink}>
                    Manage <ChevronRight className="h-4 w-4" />
                  </Link>
                }
              />
              {budgets.overall.amount > 0 && (
                <BudgetProgressCard status={budgets.overall} currency={currency} />
              )}
              {budgets.categories.length > 0 && (
                <div
                  className={
                    budgets.overall.amount > 0
                      ? 'mt-5 space-y-4 border-t border-border/70 pt-5'
                      : 'space-y-4'
                  }
                >
                  {budgets.categories.slice(0, 3).map((b) => (
                    <CategoryBudgetRow
                      key={b.category}
                      status={b}
                      currency={currency}
                      color={lookup.get(`expense:${b.category}`)?.color}
                    />
                  ))}
                </div>
              )}
            </Card>
          )}

          <Card>
            <CardHeader title="In and out" subtitle="Last 6 months" />
            <MonthlyTrendChart
              labels={stats.trend.labels}
              income={stats.trend.income}
              expense={stats.trend.expense}
              currency={currency}
            />
          </Card>

          <Card>
            <CardHeader title="Where it goes" subtitle="Expenses this month" />
            {stats.expenseByCategory.length > 0 ? (
              <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
                <CategoryPieChart data={stats.expenseByCategory} currency={currency} />
                <CategoryBreakdownList
                  data={stats.expenseByCategory}
                  currency={currency}
                  limit={5}
                />
              </div>
            ) : (
              <EmptyState
                icon={PieChart}
                title="No expenses this month"
                description="Spending shows up here as you record it."
                compact
              />
            )}
          </Card>

          <Card>
            <CardHeader
              title="Latest"
              action={
                <Link to="/transactions" className={cardLink}>
                  All transactions <ChevronRight className="h-4 w-4" />
                </Link>
              }
            />
            <TransactionList
              transactions={recent}
              lookup={lookup}
              currency={currency}
              grouped={false}
            />
          </Card>
        </>
      )}
    </div>
  );
}
