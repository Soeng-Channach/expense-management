import { describe, it, expect } from 'vitest';
import {
  roundMoney,
  convertAmount,
  resolveRates,
  toDisplayCurrency,
  RATE_PER_USD,
} from './currency';
import { summarize } from './analytics';
import { formatCurrency, formatCurrencyShort } from './format';

const digits = (s: string) => s.replace(/\D/g, '');

describe('roundMoney', () => {
  it('rounds half-cents up despite binary float error', () => {
    expect(roundMoney(1.005, 'USD')).toBe(1.01);
    expect(roundMoney(2.675, 'USD')).toBe(2.68);
  });

  it('uses whole units for riel and won', () => {
    expect(roundMoney(4100.4, 'KHR')).toBe(4100);
    expect(roundMoney(1370.5, 'KRW')).toBe(1371);
  });
});

describe('convertAmount', () => {
  it('returns the amount untouched within one currency', () => {
    expect(convertAmount(12.34, 'USD', 'USD')).toBe(12.34);
  });

  it('goes through USD for cross rates', () => {
    const rates = { USD: 1, KHR: 4000, KRW: 1400 };
    expect(convertAmount(4000, 'KHR', 'USD', rates)).toBe(1);
    expect(convertAmount(8000, 'KHR', 'KRW', rates)).toBe(2800);
  });
});

describe('resolveRates', () => {
  it('layers valid user rates over the defaults and pins USD to 1', () => {
    const rates = resolveRates({ KHR: 4050, KRW: -5, USD: 3 });
    expect(rates.KHR).toBe(4050);
    expect(rates.KRW).toBe(RATE_PER_USD.KRW);
    expect(rates.USD).toBe(1);
  });
});

describe('totals across currencies', () => {
  const rates = { USD: 1, KHR: 4000, KRW: 1000 };
  const base = { category: 'Food', description: '', date: '2026-06-01', createdAt: 0 };
  const mixed = [
    { ...base, type: 'income' as const, amount: 1000000, currency: 'KRW' }, // $1000
    { ...base, type: 'expense' as const, amount: 400000, currency: 'KHR' }, // $100
    { ...base, type: 'expense' as const, amount: 50, currency: 'USD' },
  ];

  it('summarizes mixed entries in the display currency', () => {
    expect(summarize(toDisplayCurrency(mixed, 'USD', rates))).toMatchObject({
      income: 1000,
      expense: 150,
      balance: 850,
    });
  });

  it('never changes the stored records', () => {
    toDisplayCurrency(mixed, 'KRW', rates);
    expect(mixed[1]).toMatchObject({ amount: 400000, currency: 'KHR' });
  });

  it('gives the same picture whichever display currency is chosen', () => {
    const usd = summarize(toDisplayCurrency(mixed, 'USD', rates));
    const krw = summarize(toDisplayCurrency(mixed, 'KRW', rates));
    expect(krw.balance).toBeCloseTo(usd.balance * 1000);
    expect(krw.savingsRate).toBeCloseTo(usd.savingsRate);
  });
});

describe('formatCurrency', () => {
  it('shows no decimals for riel and won', () => {
    expect(digits(formatCurrency(41000, 'KHR'))).toBe('41000');
    expect(digits(formatCurrency(13700, 'KRW'))).toBe('13700');
  });

  it('uses the riel sign instead of the ISO code', () => {
    expect(formatCurrency(41000, 'KHR')).toContain('៛');
    expect(formatCurrency(41000, 'KHR')).not.toContain('KHR');
  });

  it('prints a plain $ even where the locale would say US$', () => {
    const original = Intl.NumberFormat;
    // Force a locale that renders USD as "US$" (as many phones outside the US do).
    const forced = function (_l: unknown, o?: Intl.NumberFormatOptions) {
      return new original('en-CA', o);
    } as unknown as typeof Intl.NumberFormat;
    Intl.NumberFormat = forced;
    try {
      expect(new original('en-CA', { style: 'currency', currency: 'USD' }).format(5)).toContain('US$');
      expect(formatCurrency(1234.5, 'USD')).toBe('$1,234.50');
      expect(formatCurrency(1500, 'USD', { compact: true })).not.toContain('US');
      expect(formatCurrency(41000, 'KHR')).toBe('៛41,000');
      expect(formatCurrency(-13700, 'KRW')).toBe('−₩13,700');
    } finally {
      Intl.NumberFormat = original;
    }
  });

  it('marks negative amounts so a deficit never reads as a surplus', () => {
    expect(formatCurrency(-25, 'USD').startsWith('−')).toBe(true);
    expect(formatCurrency(-0.001, 'USD').startsWith('−')).toBe(false);
  });
});

describe('formatCurrencyShort', () => {
  it('never rounds everyday amounts', () => {
    expect(digits(formatCurrencyShort(1.25, 'USD'))).toBe('125');
    expect(digits(formatCurrencyShort(198.75, 'USD'))).toBe('19875');
    expect(digits(formatCurrencyShort(9999.99, 'USD'))).toBe('999999');
    expect(formatCurrencyShort(198750, 'KHR')).toBe('៛198,750');
  });

  it('shortens only large figures', () => {
    // The short form follows the device language ("$12.3K" in English,
    // "$1.2만" in Korean), so check that the figure was shortened rather
    // than its exact wording.
    expect(digits(formatCurrencyShort(12345.67, 'USD')).length).toBeLessThan(4);
    expect(digits(formatCurrencyShort(4100000, 'KHR')).length).toBeLessThan(4);
  });
});
