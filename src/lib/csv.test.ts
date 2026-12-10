import { describe, it, expect } from 'vitest';
import { csvField, transactionsToCSV } from './csv';
import { backupIsDue } from './backup';

describe('csvField', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvField('Lunch, with "team"')).toBe('"Lunch, with ""team"""');
    expect(csvField('two\nlines')).toBe('"two\nlines"');
  });

  it('defuses spreadsheet formulas in text but leaves numbers alone', () => {
    expect(csvField('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(csvField('@cmd')).toBe("'@cmd");
    expect(csvField(-12.5)).toBe('-12.5');
  });
});

describe('transactionsToCSV', () => {
  it('writes a header and one row per transaction, oldest first', () => {
    const csv = transactionsToCSV([
      { type: 'expense', amount: 12000, currency: 'KHR', category: 'Food', description: 'បាយ', date: '2026-06-02', createdAt: 2 },
      { type: 'income', amount: 1500.5, currency: 'USD', category: 'Salary', description: '', date: '2026-06-01', createdAt: 1 },
    ]);
    expect(csv.split('\r\n')).toEqual([
      'Date,Type,Category,Description,Amount,Currency',
      '2026-06-01,income,Salary,,1500.5,USD',
      '2026-06-02,expense,Food,បាយ,12000,KHR',
      '',
    ]);
  });
});

describe('backupIsDue', () => {
  const DAY = 86400000;
  const now = 100 * DAY;

  it('stays quiet until there is something worth protecting', () => {
    expect(backupIsDue({ transactionCount: 4 }, now)).toBe(false);
    expect(backupIsDue({ transactionCount: 5 }, now)).toBe(true);
  });

  it('asks again a month after the last backup', () => {
    expect(backupIsDue({ transactionCount: 50, lastBackupAt: now - 29 * DAY }, now)).toBe(false);
    expect(backupIsDue({ transactionCount: 50, lastBackupAt: now - 31 * DAY }, now)).toBe(true);
  });

  it('respects a snooze', () => {
    expect(backupIsDue({ transactionCount: 50, snoozedUntil: now + DAY }, now)).toBe(false);
    expect(backupIsDue({ transactionCount: 50, snoozedUntil: now - DAY }, now)).toBe(true);
  });
});
