import { describe, it, expect } from 'vitest';
import { occurrence, nextOccurrence, dueOccurrences } from './recurring';

describe('occurrence', () => {
  it('keeps the day of month, falling back to month end when needed', () => {
    expect(occurrence('2026-01-31', 'monthly', 1)).toBe('2026-02-28');
    expect(occurrence('2026-01-31', 'monthly', 2)).toBe('2026-03-31');
  });

  it('handles leap days for yearly rules', () => {
    expect(occurrence('2024-02-29', 'yearly', 1)).toBe('2025-02-28');
    expect(occurrence('2024-02-29', 'yearly', 4)).toBe('2028-02-29');
  });

  it('steps weekly rules by seven days', () => {
    expect(occurrence('2026-12-28', 'weekly', 1)).toBe('2027-01-04');
  });
});

describe('nextOccurrence', () => {
  it('returns the first date strictly after the given one', () => {
    expect(nextOccurrence('2026-01-15', 'monthly', '2026-01-15')).toBe('2026-02-15');
    expect(nextOccurrence('2026-01-15', 'monthly', '2026-03-20')).toBe('2026-04-15');
    expect(nextOccurrence('2026-01-15', 'monthly', '2025-12-01')).toBe('2026-01-15');
  });
});

describe('dueOccurrences', () => {
  it('lists dates in the window, both ends included', () => {
    expect(dueOccurrences('2026-01-05', 'weekly', '2026-01-12', '2026-01-26')).toEqual([
      '2026-01-12',
      '2026-01-19',
      '2026-01-26',
    ]);
  });

  it('is empty when nothing is due yet', () => {
    expect(dueOccurrences('2026-06-01', 'monthly', '2026-06-01', '2026-05-31')).toEqual([]);
  });

  it('caps runaway back-fills', () => {
    expect(dueOccurrences('2000-01-01', 'weekly', '2000-01-01', '2026-01-01', 10)).toHaveLength(10);
  });
});
