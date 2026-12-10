import { db, ensureSettings } from './database';
import { computeBudgets, crossedThreshold, type BudgetAlertLevel } from '@/lib/budget';
import { convertAmount, resolveRates } from '@/lib/currency';
import type { Transaction } from '@/types';

export interface BudgetAlert {
  level: BudgetAlertLevel;
  /** `''` for the overall monthly budget. */
  category: string;
  usage: number;
}

/**
 * Budgets that an expense which was *just saved* pushed past 80% or 100%.
 * Call after the transaction is stored.
 */
export async function budgetAlertsFor(
  expense: Pick<Transaction, 'amount' | 'currency' | 'category' | 'date'>
): Promise<BudgetAlert[]> {
  const month = expense.date.slice(0, 7);
  const [settings, budgets, transactions] = await Promise.all([
    ensureSettings(),
    db.budgets.where('month').equals(month).toArray(),
    db.transactions.where('type').equals('expense').toArray(),
  ]);
  const rates = resolveRates(settings.rates);
  const { overall, categories } = computeBudgets({
    month,
    budgets,
    transactions,
    settings,
    rates,
  });
  const added = convertAmount(expense.amount, expense.currency, settings.currency, rates);

  const alerts: BudgetAlert[] = [];
  for (const status of [overall, ...categories.filter((c) => c.category === expense.category)]) {
    const level = crossedThreshold(status, added);
    if (level) alerts.push({ level, category: status.category, usage: status.usage });
  }
  return alerts;
}

export function budgetAlertMessage(alert: BudgetAlert): string {
  const name = alert.category ? `${alert.category} budget` : 'monthly budget';
  return alert.level === 'over'
    ? `You are now over your ${name}`
    : `${Math.round(alert.usage)}% of your ${name} is used`;
}
