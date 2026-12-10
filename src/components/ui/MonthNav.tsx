import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { currentMonthKey, formatMonthLabel, shiftMonth } from '@/lib/date';

const button =
  'rounded-full p-2 text-content-muted transition hover:bg-surface-muted hover:text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:opacity-30 disabled:pointer-events-none';

interface MonthNavProps {
  month: string;
  onChange: (month: string) => void;
  /** Replaces the month name (e.g. "All time"); the arrows are then disabled. */
  label?: string;
  /** Small line under the label. Defaults to "This month" on the current month. */
  hint?: ReactNode;
}

/** Previous / next month switcher shared by the Budget and Transactions pages. */
export function MonthNav({ month, onChange, label, hint }: MonthNavProps) {
  const isCurrent = month === currentMonthKey();
  return (
    <div className="flex items-center justify-between">
      <button
        onClick={() => onChange(shiftMonth(month, -1))}
        aria-label="Previous month"
        disabled={label != null}
        className={button}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="text-center">
        <p className="font-display text-lg font-bold text-content">
          {label ?? formatMonthLabel(month)}
        </p>
        <div className="text-xs text-content-muted">
          {hint ?? (isCurrent && label == null ? 'This month' : null)}
        </div>
      </div>
      <button
        onClick={() => onChange(shiftMonth(month, 1))}
        aria-label="Next month"
        disabled={label != null}
        className={button}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
