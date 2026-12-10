import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import { setBudget, deleteBudget } from '@/db/repository';
import { computeBudgets, type BudgetStatus } from '@/lib/budget';
import { currentMonthKey } from '@/lib/date';
import { useSettings } from './useSettings';
import { useMoney } from './useMoney';
import type { Budget, Transaction } from '@/types';

export type { BudgetStatus };

/**
 * Overall and per-category budget status for a month (defaults to the current
 * month), expressed in the display currency.
 */
export function useMonthBudgets(month: string = currentMonthKey()) {
  const { settings } = useSettings();
  const { rates } = useMoney();
  const budgets = useLiveQuery(
    () => db.budgets.where('month').equals(month).toArray(),
    [month],
    [] as Budget[]
  );
  const transactions = useLiveQuery(
    () => db.transactions.where('type').equals('expense').toArray(),
    [],
    [] as Transaction[]
  );

  return useMemo(
    () => ({
      ...computeBudgets({ month, budgets, transactions, settings, rates }),
      /** Stored rows for this month (in their own currencies), for editing. */
      stored: budgets,
    }),
    [month, budgets, transactions, settings, rates]
  );
}

/** Overall budget status for a month. */
export function useBudget(month: string = currentMonthKey()): BudgetStatus {
  return useMonthBudgets(month).overall;
}

export function useBudgets() {
  const budgets = useLiveQuery(
    () => db.budgets.toArray(),
    [],
    [] as Budget[]
  );
  const sorted = useMemo(
    () => [...budgets].sort((a, b) => (a.month < b.month ? 1 : -1)),
    [budgets]
  );
  return { budgets: sorted, setBudget, deleteBudget };
}
