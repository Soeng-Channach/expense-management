import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Dropdown } from '@/components/ui/Dropdown';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TransactionList } from '@/components/transactions/TransactionList';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useMoney } from '@/hooks/useMoney';
import { summarize } from '@/lib/analytics';
import { formatCurrency } from '@/lib/format';
import type { TransactionType } from '@/types';

type TypeFilter = TransactionType | 'all';

export function Transactions() {
  const [type, setType] = useState<TypeFilter>('all');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');

  const { transactions } = useTransactions({
    type,
    category: category || undefined,
    search,
  });
  const { categories, lookup } = useCategories();
  const { currency, normalize } = useMoney();

  const totals = useMemo(
    () => summarize(normalize(transactions)),
    [transactions, normalize]
  );

  // Build category filter options (unique names; a color dot as the leading visual).
  const categoryOptions = useMemo(() => {
    const relevant = categories.filter((c) => type === 'all' || c.type === type);
    const seen = new Set<string>();
    const opts = [{ value: '', label: 'All categories' }] as {
      value: string;
      label: string;
      leading?: JSX.Element;
    }[];
    for (const c of relevant) {
      if (seen.has(c.name)) continue;
      seen.add(c.name);
      opts.push({
        value: c.name,
        label: c.name,
        leading: (
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: c.color ?? '#94a3b8' }}
          />
        ),
      });
    }
    return opts;
  }, [categories, type]);

  // Reset the category filter if it's no longer valid for the selected type.
  useEffect(() => {
    if (category && !categoryOptions.some((o) => o.value === category)) {
      setCategory('');
    }
  }, [categoryOptions, category]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="space-y-3" padded>
        <Input
          placeholder="Search description or category…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          prefix={<Search className="h-4 w-4" />}
          className="pl-9"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SegmentedControl<TypeFilter>
            value={type}
            onChange={setType}
            options={[
              { value: 'all', label: 'All' },
              { value: 'income', label: 'Income' },
              { value: 'expense', label: 'Expense' },
            ]}
          />
          <Dropdown
            value={category}
            onChange={setCategory}
            options={categoryOptions}
            placeholder="All categories"
          />
        </div>
      </Card>

      {/* Filtered summary */}
      <dl className="card grid grid-cols-3 divide-x divide-border/70">
        {[
          { label: 'In', value: totals.income, cls: 'text-income' },
          { label: 'Out', value: totals.expense, cls: 'text-content' },
          { label: 'Net', value: totals.balance, cls: totals.balance < 0 ? 'text-expense' : 'text-content' },
        ].map((item) => (
          <div key={item.label} className="px-3 py-3 text-center">
            <dt className="text-xs text-content-muted">{item.label}</dt>
            <dd className={`figure mt-0.5 text-base ${item.cls}`}>
              {formatCurrency(item.value, currency, { compact: true })}
            </dd>
          </div>
        ))}
      </dl>

      {/* List */}
      <Card>
        <TransactionList
          transactions={transactions}
          lookup={lookup}
          currency={currency}
          grouped
          emptyTitle={search || category || type !== 'all' ? 'Nothing matches' : 'No transactions yet'}
          emptyDescription={
            search || category || type !== 'all'
              ? 'Clear the search or pick a different filter.'
              : 'Tap the + button to record your first transaction.'
          }
        />
      </Card>
    </div>
  );
}
