/** Currency + number formatting helpers. */
import { currencyDecimals } from './currency';

export function formatCurrency(
  amount: number,
  currency = 'USD',
  opts: { signed?: boolean; compact?: boolean } = {}
): string {
  const { signed = false, compact = false } = opts;
  const decimals = currencyDecimals(currency);
  const fractionDigits = {
    minimumFractionDigits: compact ? 0 : decimals,
    maximumFractionDigits: compact ? 1 : decimals,
    notation: compact ? ('compact' as const) : ('standard' as const),
  };
  let formatted: string;
  try {
    formatted = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      ...fractionDigits,
    }).format(Math.abs(amount));
    const symbol = SYMBOL_OVERRIDES[currency];
    if (symbol) {
      // "KHR 12,345" -> "៛12,345"; suffix locales keep their own spacing.
      formatted = formatted.startsWith(currency)
        ? symbol + formatted.slice(currency.length).trimStart()
        : formatted.replace(currency, symbol);
    }
  } catch {
    // Unknown/empty currency code — fall back to a plain formatted number.
    formatted = new Intl.NumberFormat(undefined, fractionDigits).format(
      Math.abs(amount)
    );
  }
  // Amounts that round to zero carry no sign ("−$0.00" reads as a bug).
  const nonZero = /[1-9]/.test(formatted);
  if (amount < 0 && nonZero) return `−${formatted}`;
  if (signed && amount > 0 && nonZero) return `+${formatted}`;
  return formatted;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value);
}

export function formatPercent(value: number, fractionDigits = 0): string {
  return `${value.toFixed(fractionDigits)}%`;
}

/**
 * Symbols for currencies where the JS `Intl` engine returns the ISO code
 * instead of the local symbol (e.g. Khmer Riel).
 */
const SYMBOL_OVERRIDES: Record<string, string> = {
  KHR: '៛',
};

/** Returns the currency symbol for a code (best-effort, falls back to code). */
export function currencySymbol(currency = 'USD'): string {
  if (SYMBOL_OVERRIDES[currency]) return SYMBOL_OVERRIDES[currency];
  try {
    const parts = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}
