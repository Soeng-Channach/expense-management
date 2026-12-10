import { convertAmount, type Rates } from './currency';
import type { Budget, Settings, Transaction } from '@/types';

export interface BudgetStatus {
  month: string;
  /** `''` for the overall budget, otherwise the expense category name. */
  category: string;
  /** Effective limit in the display currency. */
  amount: number;
  spent: number;
  remaining: number;
  /** 0–100+ percentage of budget used. */
  usage: number;
  isSet: boolean;
  isOver: boolean;
  /** Warning threshold reached (>= 80% used). */
  isNearLimit: boolean;
}

export const NEAR_LIMIT = 80;

function status(month: string, category: string, amount: number, spent: number, isSet: boolean): BudgetStatus {
  const usage = amount > 0 ? (spent / amount) * 100 : 0;
  return {
    month,
    category,
    amount,
    spent,
    remaining: amount - spent,
    usage,
    isSet,
    isOver: amount > 0 && spent > amount,
    isNearLimit: amount > 0 && usage >= NEAR_LIMIT,
  };
}

interface BudgetInput {
  month: string;
  budgets: Budget[];
  /** All transactions, in any currency. */
  transactions: Transaction[];
  settings: Pick<Settings, 'currency' | 'defaultBudget' | 'defaultBudgetCurrency'>;
  rates: Rates;
}

/** Overall + per-category budget status for a month, in the display currency. */
export function computeBudgets({ month, budgets, transactions, settings, rates }: BudgetInput): {
  overall: BudgetStatus;
  categories: BudgetStatus[];
} {
  const display = settings.currency;
  const spentBy = new Map<string, number>();
  let total = 0;
  for (const t of transactions) {
    if (t.type !== 'expense' || !t.date.startsWith(month)) continue;
    const value = convertAmount(t.amount, t.currency, display, rates);
    total += value;
    spentBy.set(t.category, (spentBy.get(t.category) ?? 0) + value);
  }

  const mine = budgets.filter((b) => b.month === month);
  const overallBudget = mine.find((b) => b.category === '');
  const fallback =
    settings.defaultBudget != null && settings.defaultBudget > 0
      ? convertAmount(
          settings.defaultBudget,
          settings.defaultBudgetCurrency ?? display,
          display,
          rates
        )
      : 0;
  const overallAmount = overallBudget
    ? convertAmount(overallBudget.amount, overallBudget.currency, display, rates)
    : fallback;

  return {
    overall: status(month, '', overallAmount, total, overallBudget != null || fallback > 0),
    categories: mine
      .filter((b) => b.category !== '')
      .map((b) =>
        status(
          month,
          b.category,
          convertAmount(b.amount, b.currency, display, rates),
          spentBy.get(b.category) ?? 0,
          true
        )
      )
      .sort((a, b) => b.usage - a.usage),
  };
}

export type BudgetAlertLevel = 'near' | 'over';

/**
 * Which threshold (if any) a budget crossed when spending went from
 * `status.spent - added` to `status.spent`. Returns null when nothing new was
 * crossed, so a budget that is already over does not nag on every expense.
 */
export function crossedThreshold(status: BudgetStatus, added: number): BudgetAlertLevel | null {
  if (status.amount <= 0 || added <= 0) return null;
  const before = ((status.spent - added) / status.amount) * 100;
  if (status.usage > 100 && before <= 100) return 'over';
  if (status.usage >= NEAR_LIMIT && status.usage <= 100 && before < NEAR_LIMIT) return 'near';
  return null;
}
