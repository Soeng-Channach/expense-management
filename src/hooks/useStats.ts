import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import {
  summarize,
  categoryBreakdown,
  monthlyTotals,
} from '@/lib/analytics';
import { monthKey, lastMonths } from '@/lib/date';
import { useCategories } from './useCategories';
import { useMoney } from './useMoney';
import { useToday } from './useToday';
import type { Transaction } from '@/types';

/** Aggregated figures powering the dashboard summary cards & charts. */
export function useStats(trendMonths = 6) {
  const { lookup } = useCategories();
  const { normalize } = useMoney();
  const today = useToday();
  const stored = useLiveQuery(
    () => db.transactions.toArray(),
    [],
    [] as Transaction[]
  );

  return useMemo(() => {
    // Totals mix currencies, so everything is first expressed in one.
    const transactions = normalize(stored);
    const month = today.slice(0, 7);
    const allTime = summarize(transactions);

    const monthTx = transactions.filter((t) => monthKey(t.date) === month);
    const monthSummary = summarize(monthTx);

    const expenseByCategory = categoryBreakdown(monthTx, 'expense', lookup);

    const months = lastMonths(trendMonths);
    const trend = monthlyTotals(
      transactions,
      monthKey,
      months.map((m) => m.key)
    );

    return {
      balance: allTime.balance,
      totalIncome: allTime.income,
      totalExpense: allTime.expense,
      savings: allTime.balance,
      savingsRate: allTime.savingsRate,
      monthlyIncome: monthSummary.income,
      monthlyExpense: monthSummary.expense,
      monthlySavings: monthSummary.balance,
      expenseByCategory,
      trend: {
        labels: months.map((m) => m.label),
        income: trend.income,
        expense: trend.expense,
      },
      hasData: transactions.length > 0,
    };
  }, [stored, normalize, lookup, trendMonths, today]);
}
