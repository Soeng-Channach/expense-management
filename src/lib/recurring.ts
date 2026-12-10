import { addWeeks, addMonths, addYears, format, parseISO } from 'date-fns';
import type { RecurringFrequency } from '@/types';

const STEP: Record<RecurringFrequency, (d: Date, n: number) => Date> = {
  weekly: addWeeks,
  monthly: addMonths,
  yearly: addYears,
};

/** The n-th occurrence (0 = the start date itself) as yyyy-MM-dd. */
export function occurrence(
  startDate: string,
  frequency: RecurringFrequency,
  n: number
): string {
  // Always step from the start date so a rule on the 31st falls back to the
  // last day of short months without drifting to the 28th forever.
  return format(STEP[frequency](parseISO(startDate), n), 'yyyy-MM-dd');
}

/** First occurrence strictly after `after`. */
export function nextOccurrence(
  startDate: string,
  frequency: RecurringFrequency,
  after: string
): string {
  let n = 0;
  let date = startDate;
  while (date <= after) {
    n += 1;
    date = occurrence(startDate, frequency, n);
  }
  return date;
}

/**
 * Occurrences from `from` (inclusive) up to `until` (inclusive), capped so a
 * rule left alone for years cannot flood the ledger in one go.
 */
export function dueOccurrences(
  startDate: string,
  frequency: RecurringFrequency,
  from: string,
  until: string,
  cap = 520
): string[] {
  const out: string[] = [];
  let n = 0;
  let date = startDate;
  while (date < from) {
    n += 1;
    date = occurrence(startDate, frequency, n);
  }
  while (date <= until && out.length < cap) {
    out.push(date);
    n += 1;
    date = occurrence(startDate, frequency, n);
  }
  return out;
}

export const FREQUENCY_LABEL: Record<RecurringFrequency, string> = {
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};
