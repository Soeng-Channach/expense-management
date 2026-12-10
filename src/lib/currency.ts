import type { Transaction } from '@/types';

export interface CurrencyInfo {
  code: string;
  name: string;
  /** Fraction digits used in everyday amounts (riel and won have none). */
  decimals: number;
}

/** Currencies offered when entering amounts and as the display currency. */
export const CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', name: 'US Dollar', decimals: 2 },
  { code: 'KHR', name: 'Cambodian Riel', decimals: 0 },
];

/**
 * No longer offered, but still understood so records entered in them keep
 * their amounts, formatting and conversion.
 */
const RETIRED_CURRENCIES: CurrencyInfo[] = [
  { code: 'KRW', name: 'South Korean Won', decimals: 0 },
];

const KNOWN_CURRENCIES = [...CURRENCIES, ...RETIRED_CURRENCIES];

export function isOffered(code: string): boolean {
  return CURRENCIES.some((c) => c.code === code);
}

/**
 * The offered currencies, plus `current` when it is a retired one, so an
 * existing record or setting is shown as it is instead of silently changed.
 */
export function currencyChoices(current?: string): CurrencyInfo[] {
  const extra = KNOWN_CURRENCIES.find((c) => c.code === current && !isOffered(c.code));
  return extra ? [...CURRENCIES, extra] : CURRENCIES;
}

/**
 * Approximate units per 1 USD. The app is offline-first and never fetches live
 * rates, so these only seed the editable rates in Settings.
 */
export const RATE_PER_USD: Record<string, number> = {
  USD: 1,
  KHR: 4100,
  KRW: 1370,
};

export type Rates = Record<string, number>;

/** User rates merged over the defaults; invalid entries are ignored. */
export function resolveRates(custom?: Rates): Rates {
  const rates: Rates = { ...RATE_PER_USD };
  for (const [code, value] of Object.entries(custom ?? {})) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      rates[code] = value;
    }
  }
  rates.USD = 1;
  return rates;
}

/** Suggested cross-rate from one currency to another (via USD). */
export function defaultRate(from: string, to: string, rates: Rates = RATE_PER_USD): number {
  const f = rates[from] ?? 1;
  const t = rates[to] ?? 1;
  return t / f;
}

export function currencyName(code: string): string {
  return KNOWN_CURRENCIES.find((c) => c.code === code)?.name ?? code;
}

export function currencyDecimals(code: string): number {
  return KNOWN_CURRENCIES.find((c) => c.code === code)?.decimals ?? 2;
}

/**
 * Rounds to the currency's smallest everyday unit. Scales through a string
 * exponent so binary float artifacts (1.005 * 100 = 100.49999…) do not round
 * the wrong way.
 */
export function roundMoney(amount: number, currency: string): number {
  const d = currencyDecimals(currency);
  const scaled = Math.round(Number(`${amount}e${d}`));
  if (!Number.isFinite(scaled)) return amount; // exponent-notation or non-finite input
  return Number(`${scaled}e-${d}`);
}

/** Converts an amount between currencies via USD. Not rounded. */
export function convertAmount(
  amount: number,
  from: string,
  to: string,
  rates: Rates = RATE_PER_USD
): number {
  if (from === to) return amount;
  return amount * defaultRate(from, to, rates);
}

/**
 * Re-expresses transactions in one display currency so they can be totalled.
 * Stored records are untouched; this only maps copies for analytics.
 */
export function toDisplayCurrency<T extends Pick<Transaction, 'amount' | 'currency'>>(
  items: T[],
  display: string,
  rates: Rates = RATE_PER_USD
): T[] {
  return items.map((t) =>
    t.currency === display
      ? t
      : { ...t, amount: convertAmount(t.amount, t.currency, display, rates), currency: display }
  );
}
