import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatCurrency, formatPercent } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { BudgetStatus } from '@/hooks/useBudgets';

interface BudgetProgressCardProps {
  status: BudgetStatus;
  currency: string;
}

/** Overall budget: what is left, said first, then the bar behind it. */
export function BudgetProgressCard({ status, currency }: BudgetProgressCardProps) {
  const { amount, spent, remaining, usage, isOver, isNearLimit } = status;

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p
            className={cn(
              'figure text-3xl',
              isOver ? 'text-expense' : 'text-content'
            )}
          >
            {formatCurrency(Math.abs(remaining), currency)}
          </p>
          <p className="mt-0.5 text-sm text-content-muted">
            {isOver ? 'over budget' : 'left to spend'}
          </p>
        </div>
        <p className="text-right text-sm tabular-nums text-content-muted">
          {formatCurrency(spent, currency)} of {formatCurrency(amount, currency)}
        </p>
      </div>

      <ProgressBar value={usage} className="mt-4 h-3" />

      {(isOver || isNearLimit) && (
        <p
          className={cn(
            'mt-3 text-sm font-medium',
            isOver ? 'text-expense' : 'text-accent-700 dark:text-accent-400'
          )}
        >
          {isOver
            ? 'Spending has passed the limit for this month.'
            : `${formatPercent(usage)} used. Go easy for the rest of the month.`}
        </p>
      )}
    </div>
  );
}
