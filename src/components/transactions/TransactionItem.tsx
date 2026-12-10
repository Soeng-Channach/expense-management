import { Repeat, Trash2 } from 'lucide-react';
import { getIcon } from '@/lib/icons';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Transaction, Category } from '@/types';

interface TransactionItemProps {
  transaction: Transaction;
  category?: Category;
  /** Display currency. */
  currency: string;
  /** Value in the display currency; shown when the entry is in another one. */
  converted?: number;
  onEdit: (t: Transaction) => void;
  onDelete: (t: Transaction) => void;
}

export function TransactionItem({
  transaction,
  category,
  currency,
  converted,
  onEdit,
  onDelete,
}: TransactionItemProps) {
  const Icon = getIcon(category?.icon);
  const isIncome = transaction.type === 'income';
  const color = category?.color ?? '#94a3b8';
  const foreign = transaction.currency !== currency && converted != null;

  return (
    <div className="group flex items-center gap-1 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-muted">
      <button
        onClick={() => onEdit(transaction)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
      >
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: `${color}1f`, color }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-content">
            {transaction.description || transaction.category}
          </span>
          <span className="flex items-center gap-1.5 truncate text-xs text-content-muted">
            {transaction.category}
            {transaction.recurringId != null && (
              <Repeat className="h-3 w-3 shrink-0" aria-label="Repeating" />
            )}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span
            className={cn(
              'figure block text-sm',
              isIncome ? 'text-income' : 'text-content'
            )}
          >
            {formatCurrency(
              isIncome ? transaction.amount : -transaction.amount,
              transaction.currency,
              { signed: true }
            )}
          </span>
          {foreign && (
            <span className="block text-xs tabular-nums text-content-muted">
              ≈ {formatCurrency(converted, currency)}
            </span>
          )}
        </span>
      </button>
      <button
        onClick={() => onDelete(transaction)}
        aria-label="Delete transaction"
        className="rounded-lg p-1.5 text-content-muted transition hover:bg-expense/10 hover:text-expense focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-expense/40 sm:opacity-0 sm:focus:opacity-100 sm:group-hover:opacity-100"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
