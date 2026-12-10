import { useEffect, useMemo, useState } from 'react';
import { Copy, Pencil, Trash2, Wallet } from 'lucide-react';
import { MonthNav } from '@/components/ui/MonthNav';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dropdown } from '@/components/ui/Dropdown';
import { BudgetProgressCard } from '@/components/budget/BudgetProgressCard';
import { CategoryBudgetRow } from '@/components/budget/CategoryBudgetRow';
import { CategoryBreakdownList } from '@/components/CategoryBreakdownList';
import { EmptyState } from '@/components/ui/EmptyState';
import { useMonthBudgets } from '@/hooks/useBudgets';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useMoney } from '@/hooks/useMoney';
import { useSettings } from '@/hooks/useSettings';
import { useToast } from '@/context/ToastContext';
import {
  setBudget,
  deleteBudget,
  copyBudgets,
  setDefaultBudget,
} from '@/db/repository';
import { categoryBreakdown } from '@/lib/analytics';
import { roundMoney, currencyDecimals } from '@/lib/currency';
import { currentMonthKey, monthKey, formatMonthLabel, shiftMonth } from '@/lib/date';
import { convertAmount } from '@/lib/currency';
import { currencySymbol } from '@/lib/format';

const iconButton =
  'rounded-lg p-1.5 text-content-muted transition hover:bg-surface-muted hover:text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40';

export function Budget() {
  const [month, setMonth] = useState(currentMonthKey());
  const { overall, categories, stored } = useMonthBudgets(month);
  const previous = useMonthBudgets(shiftMonth(month, -1));
  const { all } = useTransactions();
  const { byType, lookup } = useCategories();
  const { currency, convert, normalize, rates } = useMoney();
  const { settings } = useSettings();
  const { toast } = useToast();

  const decimals = currencyDecimals(currency);
  const amountProps = {
    type: 'number' as const,
    step: decimals === 0 ? '1' : '0.01',
    inputMode: decimals === 0 ? ('numeric' as const) : ('decimal' as const),
    prefix: currencySymbol(currency),
    placeholder: decimals === 0 ? '0' : '0.00',
  };

  const overallRow = useMemo(() => stored.find((b) => b.category === ''), [stored]);
  // The budget that applies to every month without one of its own.
  const everyMonthAmount =
    settings.defaultBudget != null && settings.defaultBudget > 0
      ? roundMoney(
          convertAmount(
            settings.defaultBudget,
            settings.defaultBudgetCurrency ?? currency,
            currency,
            rates
          ),
          currency
        )
      : null;
  const [amount, setAmount] = useState('');
  const [everyMonth, setEveryMonth] = useState(true);
  const [category, setCategory] = useState('');
  const [categoryAmount, setCategoryAmount] = useState('');

  // Keep the input in sync with the selected month's saved budget, shown in
  // the display currency even if it was entered in another one.
  useEffect(() => {
    setAmount(
      overallRow
        ? String(roundMoney(convert(overallRow.amount, overallRow.currency), currency))
        : everyMonthAmount != null
          ? String(everyMonthAmount)
          : ''
    );
    // Ticked unless this month has an amount of its own.
    setEveryMonth(!overallRow);
  }, [overallRow, everyMonthAmount, convert, currency]);

  useEffect(() => {
    setCategory('');
    setCategoryAmount('');
  }, [month]);

  const breakdown = useMemo(
    () =>
      categoryBreakdown(
        normalize(all.filter((t) => monthKey(t.date) === month)),
        'expense',
        lookup
      ),
    [all, month, lookup, normalize]
  );

  const categoryOptions = byType.expense.map((c) => ({
    value: c.name,
    label: c.name,
    leading: (
      <span
        className="h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: c.color ?? '#94a3b8' }}
      />
    ),
  }));

  const parse = (raw: string) => {
    const value = parseFloat(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  const saveOverall = async () => {
    const value = parse(amount);
    if (value == null) {
      toast('Enter a budget amount above 0', 'error');
      return;
    }
    if (everyMonth) {
      await setDefaultBudget(value, currency, month);
      toast('Budget saved for every month', 'success');
    } else {
      await setBudget(month, value, currency);
      toast(`Budget saved for ${formatMonthLabel(month)}`, 'success');
    }
  };

  const removeOverall = async () => {
    if (overallRow?.id != null) {
      await deleteBudget(overallRow.id);
      toast(
        everyMonthAmount != null
          ? 'Back to your every-month budget'
          : 'Budget removed',
        'success'
      );
    } else {
      await setDefaultBudget(null, currency);
      toast('Budget removed', 'success');
    }
  };

  const saveCategory = async () => {
    const value = parse(categoryAmount);
    if (!category) {
      toast('Pick a category first', 'error');
      return;
    }
    if (value == null) {
      toast('Enter a budget amount above 0', 'error');
      return;
    }
    await setBudget(month, value, currency, category);
    toast(`${category} budget saved`, 'success');
    setCategory('');
    setCategoryAmount('');
  };

  const remove = async (name: string) => {
    const row = stored.find((b) => b.category === name);
    if (row?.id == null) return;
    await deleteBudget(row.id);
    toast(name ? `${name} budget removed` : 'Budget removed', 'success');
  };

  const copyPrevious = async () => {
    const copied = await copyBudgets(shiftMonth(month, -1), month);
    toast(
      copied ? `Copied ${copied} ${copied === 1 ? 'budget' : 'budgets'}` : 'Nothing to copy',
      copied ? 'success' : 'info'
    );
  };

  const canCopy = stored.length === 0 && previous.stored.length > 0;

  return (
    <div className="space-y-4">
      <MonthNav month={month} onChange={setMonth} />

      {canCopy && (
        <Button variant="secondary" fullWidth onClick={copyPrevious}>
          <Copy className="h-4 w-4" /> Copy budgets from {formatMonthLabel(shiftMonth(month, -1))}
        </Button>
      )}

      {/* Overall */}
      <Card>
        <CardHeader title="Monthly budget" subtitle="A limit on everything you spend this month" />
        {overall.amount > 0 ? (
          <BudgetProgressCard status={overall} currency={currency} />
        ) : (
          <EmptyState
            icon={Wallet}
            title="No monthly budget"
            description="Set a limit below and this page tracks your spending against it."
            compact
          />
        )}
        <div className="mt-5 border-t border-border/70 pt-5">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                {...amountProps}
                aria-label="Monthly budget amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <Button onClick={saveOverall}>
              {overall.amount > 0 ? 'Update' : 'Set budget'}
            </Button>
            {overall.amount > 0 && (
              <Button variant="ghost" size="icon" onClick={removeOverall} aria-label="Remove monthly budget">
                <Trash2 className="h-5 w-5" />
              </Button>
            )}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-content">
            <input
              type="checkbox"
              checked={everyMonth}
              onChange={(e) => setEveryMonth(e.target.checked)}
              className="h-4.5 w-4.5 rounded border-border accent-brand-700"
            />
            Use this budget every month
          </label>
          {!everyMonth && (
            <p className="mt-1 pl-7 text-xs text-content-muted">
              Applies to {formatMonthLabel(month)} only.
            </p>
          )}
        </div>
      </Card>

      {/* Per category */}
      <Card>
        <CardHeader title="Category budgets" subtitle="Separate limits for the categories you want to watch" />
        {categories.length > 0 && (
          <div className="mb-5 space-y-4">
            {categories.map((b) => (
              <CategoryBudgetRow
                key={b.category}
                status={b}
                currency={currency}
                color={lookup.get(`expense:${b.category}`)?.color}
                actions={
                  <>
                    <button
                      className={iconButton}
                      aria-label={`Edit ${b.category} budget`}
                      onClick={() => {
                        setCategory(b.category);
                        setCategoryAmount(String(roundMoney(b.amount, currency)));
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className={iconButton}
                      aria-label={`Remove ${b.category} budget`}
                      onClick={() => remove(b.category)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                }
              />
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Dropdown
            value={category}
            onChange={setCategory}
            options={categoryOptions}
            placeholder="Category"
          />
          <Input
            {...amountProps}
            aria-label="Category budget amount"
            value={categoryAmount}
            onChange={(e) => setCategoryAmount(e.target.value)}
          />
          <Button onClick={saveCategory} className="col-span-2 sm:col-span-1">
            {categories.some((b) => b.category === category) ? 'Update' : 'Add limit'}
          </Button>
        </div>
      </Card>

      {/* Spending breakdown */}
      {breakdown.length > 0 && (
        <Card>
          <CardHeader title="Where it went" subtitle="Expenses by category" />
          <CategoryBreakdownList data={breakdown} currency={currency} />
        </Card>
      )}
    </div>
  );
}
