import { useMemo } from 'react';
import { useSettings } from './useSettings';
import {
  convertAmount,
  resolveRates,
  toDisplayCurrency,
  type Rates,
} from '@/lib/currency';
import type { Transaction } from '@/types';

export interface Money {
  /** Display currency for totals, charts and budgets. */
  currency: string;
  rates: Rates;
  /** Converts an amount in `from` into the display currency. */
  convert: (amount: number, from: string) => number;
  /** Copies of the transactions re-expressed in the display currency. */
  normalize: (transactions: Transaction[]) => Transaction[];
}

/** Display currency + exchange rates, with helpers to total mixed currencies. */
export function useMoney(): Money {
  const { settings } = useSettings();
  const currency = settings.currency;
  const rates = useMemo(() => resolveRates(settings.rates), [settings.rates]);
  return useMemo(
    () => ({
      currency,
      rates,
      convert: (amount: number, from: string) =>
        convertAmount(amount, from, currency, rates),
      normalize: (transactions: Transaction[]) =>
        toDisplayCurrency(transactions, currency, rates),
    }),
    [currency, rates]
  );
}
