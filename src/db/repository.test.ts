import { describe, it, expect, beforeEach } from 'vitest';
import { db } from './database';
import { DEFAULT_CATEGORIES } from './seed';
import {
  addTransaction,
  updateCategory,
  addCategory,
  setBudget,
  copyBudgets,
  setDefaultBudget,
  addRecurring,
  processRecurring,
  setRecurringActive,
  updateSettings,
  exportData,
  importData,
  validateBackup,
  clearAllData,
} from './repository';
import { budgetAlertsFor } from './alerts';
import { computeBudgets } from '@/lib/budget';

// Each test starts from a freshly seeded database.
beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('addTransaction', () => {
  it('stamps createdAt and returns the new id', async () => {
    const id = await addTransaction({
      type: 'expense',
      amount: 12.5,
      currency: 'USD',
      category: 'Food',
      description: 'Lunch',
      date: '2026-06-01',
    });
    const saved = await db.transactions.get(id);
    expect(saved?.amount).toBe(12.5);
    expect(typeof saved?.createdAt).toBe('number');
    expect(saved?.createdAt).toBeGreaterThan(0);
  });
});

describe('updateCategory rename sync', () => {
  it('renames matching transactions but leaves other types untouched', async () => {
    const cat = await db.categories
      .where('[name+type]')
      .equals(['Food', 'expense'])
      .first();
    expect(cat?.id).toBeDefined();

    await addTransaction({
      type: 'expense',
      amount: 10,
      currency: 'USD',
      category: 'Food',
      description: '',
      date: '2026-06-01',
    });
    // An income transaction that happens to share the name must NOT be renamed.
    await addTransaction({
      type: 'income',
      amount: 10,
      currency: 'USD',
      category: 'Food',
      description: '',
      date: '2026-06-01',
    });

    await updateCategory(cat!.id!, { name: 'Groceries' });

    const expense = await db.transactions.where('type').equals('expense').first();
    const income = await db.transactions.where('type').equals('income').first();
    expect(expense?.category).toBe('Groceries');
    expect(income?.category).toBe('Food');
  });
});

describe('setBudget', () => {
  it('inserts then updates the same month (upsert)', async () => {
    await setBudget('2026-06', 1000, 'USD');
    await setBudget('2026-06', 1500, 'USD');
    const rows = await db.budgets.where('month').equals('2026-06').toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(1500);
  });
});

describe('export / import round-trip', () => {
  it('restores an exported snapshot exactly', async () => {
    await addTransaction({
      type: 'income',
      amount: 500,
      currency: 'USD',
      category: 'Salary',
      description: 'June pay',
      date: '2026-06-01',
    });
    await addCategory({ name: 'Pets', type: 'expense', color: '#abc' });
    await setBudget('2026-06', 800, 'USD');

    const backup = await exportData();
    expect(validateBackup(backup)).toBe(true);

    // Wipe and restore.
    await db.transactions.clear();
    await db.categories.clear();
    await db.budgets.clear();
    await importData(backup);

    const [tx, cats, budgets] = await Promise.all([
      db.transactions.toArray(),
      db.categories.toArray(),
      db.budgets.toArray(),
    ]);
    expect(tx).toHaveLength(1);
    expect(tx[0].description).toBe('June pay');
    expect(cats.some((c) => c.name === 'Pets')).toBe(true);
    expect(budgets[0].amount).toBe(800);
  });
});

describe('validateBackup', () => {
  const good = {
    app: 'track-expense',
    version: 1,
    exportedAt: '2026-06-01T00:00:00.000Z',
    data: {
      transactions: [
        {
          type: 'expense',
          amount: 10,
          category: 'Food',
          description: '',
          date: '2026-06-01',
          createdAt: 1,
        },
      ],
      categories: [{ name: 'Food', type: 'expense' }],
      budgets: [{ month: '2026-06', amount: 100 }],
      settings: [{ darkMode: false, currency: 'USD' }],
    },
  };

  it('accepts a well-formed backup', () => {
    expect(validateBackup(good)).toBe(true);
  });

  it('rejects a foreign app marker', () => {
    expect(validateBackup({ ...good, app: 'something-else' })).toBe(false);
  });

  it('rejects a backup from a newer app version', () => {
    expect(validateBackup({ ...good, version: 99 })).toBe(false);
  });

  it('rejects a transaction with a non-numeric amount', () => {
    const bad = {
      ...good,
      data: {
        ...good.data,
        transactions: [{ ...good.data.transactions[0], amount: 'lots' }],
      },
    };
    expect(validateBackup(bad)).toBe(false);
  });

  it('rejects a budget with a malformed month key', () => {
    const bad = {
      ...good,
      data: { ...good.data, budgets: [{ month: 'June', amount: 100 }] },
    };
    expect(validateBackup(bad)).toBe(false);
  });

  it('rejects non-object and missing-data values', () => {
    expect(validateBackup(null)).toBe(false);
    expect(validateBackup('nope')).toBe(false);
    expect(validateBackup({ app: 'track-expense', version: 1 })).toBe(false);
  });
});

describe('clearAllData', () => {
  it('wipes user data and restores factory categories + settings', async () => {
    await addTransaction({
      type: 'expense',
      amount: 1,
      currency: 'USD',
      category: 'Food',
      description: '',
      date: '2026-06-01',
    });
    await setBudget('2026-06', 100, 'USD');

    await clearAllData();

    expect(await db.transactions.count()).toBe(0);
    expect(await db.budgets.count()).toBe(0);
    expect(await db.categories.count()).toBe(DEFAULT_CATEGORIES.length);
    expect((await db.settings.get(1))?.currency).toBe('USD');
  });
});

describe('amount rounding', () => {
  it('rounds to the currency unit: cents for USD, whole riel for KHR', async () => {
    const usd = await addTransaction({
      type: 'expense',
      amount: 1.005,
      currency: 'USD',
      category: 'Food',
      description: '',
      date: '2026-06-01',
    });
    const khr = await addTransaction({
      type: 'expense',
      amount: 4100.6,
      currency: 'KHR',
      category: 'Food',
      description: '',
      date: '2026-06-01',
    });
    expect((await db.transactions.get(usd))?.amount).toBe(1.01);
    expect((await db.transactions.get(khr))?.amount).toBe(4101);
  });
});

describe('category budgets', () => {
  it('keeps the overall budget and each category budget separate', async () => {
    await setBudget('2026-06', 1000, 'USD');
    await setBudget('2026-06', 200, 'USD', 'Food');
    await setBudget('2026-06', 250, 'USD', 'Food');
    const rows = await db.budgets.where('month').equals('2026-06').toArray();
    expect(rows).toHaveLength(2);
    expect(rows.find((b) => b.category === '')?.amount).toBe(1000);
    expect(rows.find((b) => b.category === 'Food')?.amount).toBe(250);
  });

  it('follows a category rename', async () => {
    const cat = await db.categories.where('[name+type]').equals(['Food', 'expense']).first();
    await setBudget('2026-06', 200, 'USD', 'Food');
    await updateCategory(cat!.id!, { name: 'Groceries' });
    const rows = await db.budgets.toArray();
    expect(rows[0].category).toBe('Groceries');
  });

  it('copies a month without overwriting budgets already set', async () => {
    await setBudget('2026-05', 900, 'USD');
    await setBudget('2026-05', 4000000, 'KHR', 'Food');
    await setBudget('2026-06', 1200, 'USD');

    expect(await copyBudgets('2026-05', '2026-06')).toBe(1);

    const june = await db.budgets.where('month').equals('2026-06').toArray();
    expect(june.find((b) => b.category === '')?.amount).toBe(1200);
    expect(june.find((b) => b.category === 'Food')).toMatchObject({
      amount: 4000000,
      currency: 'KHR',
    });
  });
});

describe('repeating transactions', () => {
  const rent = {
    type: 'expense' as const,
    amount: 500,
    currency: 'USD',
    category: 'Bills',
    description: 'Rent',
    frequency: 'monthly' as const,
    startDate: '2026-01-31',
  };

  it('records every occurrence that is already due and schedules the next', async () => {
    const id = await addRecurring(rent, '2026-03-15');
    const dates = (await db.transactions.orderBy('date').toArray()).map((t) => t.date);
    // Jan 31 -> Feb 28 (short month) -> next is Mar 31, not yet due.
    expect(dates).toEqual(['2026-01-31', '2026-02-28']);
    expect((await db.recurring.get(id))?.nextDate).toBe('2026-03-31');
    expect((await db.transactions.toArray()).every((t) => t.recurringId === id)).toBe(true);
  });

  it('never records an occurrence twice', async () => {
    await addRecurring(rent, '2026-03-15');
    expect(await processRecurring('2026-03-15')).toBe(0);
    expect(await processRecurring('2026-03-31')).toBe(1);
    expect(await processRecurring('2026-03-31')).toBe(0);
    expect(await db.transactions.count()).toBe(3);
  });

  it('skips paused rules and does not back-fill the pause on resume', async () => {
    const id = await addRecurring(rent, '2026-01-31');
    await setRecurringActive(id, false);
    expect(await processRecurring('2026-04-15')).toBe(0);

    await setRecurringActive(id, true, '2026-04-15');
    expect((await db.recurring.get(id))?.nextDate).toBe('2026-04-30');
    expect(await processRecurring('2026-04-30')).toBe(1);
    expect(await db.transactions.count()).toBe(2);
  });

  it('stops after the end date', async () => {
    const id = await addRecurring({ ...rent, endDate: '2026-02-28' }, '2026-06-01');
    expect(await db.transactions.count()).toBe(2);
    expect((await db.recurring.get(id))?.active).toBe(false);
  });
});

describe('importData merge', () => {
  it('adds only what is missing and keeps local data and settings', async () => {
    await addTransaction({
      type: 'expense',
      amount: 10,
      currency: 'USD',
      category: 'Food',
      description: 'Shared',
      date: '2026-06-01',
    });
    await setBudget('2026-06', 800, 'USD');
    const backup = await exportData();

    // Local changes after the backup was taken.
    await addTransaction({
      type: 'expense',
      amount: 5,
      currency: 'USD',
      category: 'Food',
      description: 'Local only',
      date: '2026-06-02',
    });
    await setBudget('2026-06', 999, 'USD');
    await updateSettings({ currency: 'KRW' });

    // The backup also holds something this device never saw.
    backup.data.transactions.push({
      type: 'income',
      amount: 2000000,
      currency: 'KRW',
      category: 'Salary',
      description: 'Backup only',
      date: '2026-06-03',
      createdAt: 123,
    });
    backup.data.categories.push({ name: 'Pets', type: 'expense' });

    const added = await importData(backup, 'merge');

    expect(added).toMatchObject({ transactions: 1, categories: 1, budgets: 0 });
    const descriptions = (await db.transactions.toArray()).map((t) => t.description).sort();
    expect(descriptions).toEqual(['Backup only', 'Local only', 'Shared']);
    expect((await db.budgets.toArray())[0].amount).toBe(999);
    expect((await db.settings.get(1))?.currency).toBe('KRW');
  });

  it('is idempotent: merging the same backup twice adds nothing', async () => {
    await addRecurring(
      {
        type: 'expense',
        amount: 9.99,
        currency: 'USD',
        category: 'Entertainment',
        description: 'Streaming',
        frequency: 'monthly',
        startDate: '2026-05-01',
      },
      '2026-06-15'
    );
    const backup = await exportData();
    await clearAllData();

    const first = await importData(backup, 'merge');
    const second = await importData(backup, 'merge');

    expect(first).toMatchObject({ transactions: 2, recurring: 1 });
    expect(second).toEqual({ transactions: 0, categories: 0, budgets: 0, recurring: 0 });
    // Generated transactions still point at the (re-numbered) rule.
    const rule = (await db.recurring.toArray())[0];
    expect((await db.transactions.toArray()).every((t) => t.recurringId === rule.id)).toBe(true);
  });
});

describe('version 1 backups', () => {
  it('stamps amounts with the currency the old backup was kept in', async () => {
    const v1 = {
      app: 'track-expense' as const,
      version: 1,
      exportedAt: '2026-06-01T00:00:00.000Z',
      data: {
        transactions: [
          { type: 'expense', amount: 41000, category: 'Food', description: '', date: '2026-06-01', createdAt: 1 },
        ],
        categories: [{ name: 'Food', type: 'expense' }],
        budgets: [{ month: '2026-06', amount: 2000000 }],
        settings: [{ darkMode: false, currency: 'KHR', defaultBudget: 1000000 }],
      },
    };
    expect(validateBackup(v1)).toBe(true);
    await importData(v1 as unknown as Parameters<typeof importData>[0]);

    expect((await db.transactions.toArray())[0].currency).toBe('KHR');
    expect((await db.budgets.toArray())[0]).toMatchObject({ category: '', currency: 'KHR' });
    expect((await db.settings.toArray())[0].defaultBudgetCurrency).toBe('KHR');
  });
});

describe('budget alerts', () => {
  it('fires once when an expense crosses 80%, and again past 100%', async () => {
    await setBudget('2026-06', 100, 'USD');
    await setBudget('2026-06', 400000, 'KHR', 'Food'); // about $97.56
    const spend = async (amount: number, category = 'Food') => {
      const expense = {
        type: 'expense' as const,
        amount,
        currency: 'USD',
        category,
        description: '',
        date: '2026-06-10',
      };
      await addTransaction(expense);
      return (await budgetAlertsFor(expense)).map((a) => `${a.category || 'overall'}:${a.level}`);
    };

    expect(await spend(50)).toEqual([]);
    expect(await spend(35)).toEqual(['overall:near', 'Food:near']);
    expect(await spend(5)).toEqual([]); // still between 80% and 100%
    expect(await spend(20, 'Transport')).toEqual(['overall:over']);
    expect(await spend(1)).toEqual([]); // already over: no repeat
  });
});

describe('every-month budget', () => {
  it('applies to months without their own budget and yields to ones that have it', async () => {
    await setBudget('2026-06', 500, 'USD');
    await setDefaultBudget(800, 'USD');
    const settings = (await db.settings.get(1))!;
    const budgetFor = async (month: string) =>
      computeBudgets({
        month,
        budgets: await db.budgets.toArray(),
        transactions: [],
        settings,
        rates: { USD: 1, KHR: 4100 },
      }).overall.amount;

    expect(await budgetFor('2026-06')).toBe(500);
    expect(await budgetFor('2026-07')).toBe(800);
    expect(await budgetFor('2027-01')).toBe(800);
  });

  it('replaces the month amount when saved from that month, and can be cleared', async () => {
    await setBudget('2026-06', 500, 'USD');
    await setBudget('2026-06', 100, 'USD', 'Food');
    await setDefaultBudget(800, 'USD', '2026-06');

    const rows = await db.budgets.toArray();
    expect(rows.map((b) => b.category)).toEqual(['Food']); // category limit untouched
    expect((await db.settings.get(1))?.defaultBudget).toBe(800);

    await setDefaultBudget(null, 'USD');
    expect((await db.settings.get(1))?.defaultBudget).toBeUndefined();
  });
});

describe('resuming a repeating transaction on its due date', () => {
  it('is recorded by the next processing run, once', async () => {
    const id = await addRecurring(
      {
        type: 'expense',
        amount: 10,
        currency: 'USD',
        category: 'Bills',
        description: 'Gym',
        frequency: 'weekly',
        startDate: '2026-06-01',
      },
      '2026-06-01'
    );
    await setRecurringActive(id, false);
    await setRecurringActive(id, true, '2026-06-15'); // a due date
    expect((await db.recurring.get(id))?.nextDate).toBe('2026-06-15');
    expect(await processRecurring('2026-06-15')).toBe(1);
    expect(await processRecurring('2026-06-15')).toBe(0);
  });
});
