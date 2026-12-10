import type { Transaction } from '@/types';

/** Quotes a field when needed and neutralises spreadsheet formula injection. */
export function csvField(value: string | number): string {
  let s = String(value);
  // A description like "=HYPERLINK(...)" must open as text, not as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const HEADER = ['Date', 'Type', 'Category', 'Description', 'Amount', 'Currency'];

/** Transactions as CSV, oldest first, one row per transaction. */
export function transactionsToCSV(transactions: Transaction[]): string {
  const rows = [...transactions]
    .sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1))
    .map((t) =>
      [t.date, t.type, t.category, t.description, t.amount, t.currency].map(csvField).join(',')
    );
  return [HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}
