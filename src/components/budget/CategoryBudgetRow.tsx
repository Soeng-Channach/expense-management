import type { ReactNode } from 'react';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { BudgetStatus } from '@/hooks/useBudgets';

interface CategoryBudgetRowProps {
  status: BudgetStatus;
  currency: string;
  color?: string;
  /** Edit / remove controls, shown on the Budget page only. */
  actions?: ReactNode;
}

export function CategoryBudgetRow({
  status,
  currency,
  color = '#94a3b8',
  actions,
}: CategoryBudgetRowProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium text-content">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          <span className="truncate">{status.category}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <span
            className={cn(
              'tabular-nums',
              status.isOver ? 'font-semibold text-expense' : 'text-content-muted'
            )}
          >
            {formatCurrency(status.spent, currency)} of{' '}
            {formatCurrency(status.amount, currency)}
          </span>
          {actions}
        </span>
      </div>
      <ProgressBar value={status.usage} className="h-2" />
    </div>
  );
}
