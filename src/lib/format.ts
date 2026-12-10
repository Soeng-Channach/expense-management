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
    // Built from parts so the symbol is ours on every device: some locales
    // would otherwise print "US$" or the bare code "KHR".
    formatted = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      ...fractionDigits,
    })
      .formatToParts(Math.abs(amount))
      .map((part) =>
        part.type === 'currency' ? (SYMBOLS[currency] ?? part.value) : part.value
      )
      .join('');
    // "៛ 12,345" -> "៛12,345" when the locale put a space after a leading symbol.
    const symbol = SYMBOLS[currency];
    if (symbol && formatted.startsWith(symbol)) {
      formatted = symbol + formatted.slice(symbol.length).trimStart();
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

/**
 * For tight spots such as summary strips: the exact amount whenever it fits
 * ("$198.75", "៛198,750"), and a shortened one only when it would not
 * ("$12.3K", "៛4.1M"). Everyday amounts are never rounded, so they always
 * match the rest of the page.
 */
export function formatCurrencyShort(amount: number, currency = 'USD'): string {
  const exact = formatCurrency(amount, currency);
  return exact.length <= 9 ? exact : formatCurrency(amount, currency, { compact: true });
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value);
}

export function formatPercent(value: number, fractionDigits = 0): string {
  return `${value.toFixed(fractionDigits)}%`;
}

/** Symbols shown for the app's currencies, the same on every device. */
const SYMBOLS: Record<string, string> = {
  USD: '$',
  KHR: '៛',
  KRW: '₩',
};

/** Returns the currency symbol for a code (best-effort, falls back to code). */
export function currencySymbol(currency = 'USD'): string {
  if (SYMBOLS[currency]) return SYMBOLS[currency];
  try {
    const parts = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}
