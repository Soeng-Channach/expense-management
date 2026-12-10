import { describe, it, expect } from 'vitest';
import Dexie from 'dexie';
import { ExpenseDB } from './database';

/** Builds a database exactly as app version 1.0 left it on a user's device. */
async function seedV1(name: string) {
  const old = new Dexie(name);
  old.version(1).stores({
    transactions: '++id, type, category, date, createdAt',
    categories: '++id, type, &[name+type]',
    budgets: '++id, &month',
    settings: '++id',
  });
  await old.open();
  await old.table('settings').add({ id: 1, darkMode: true, currency: 'KHR', defaultBudget: 2000000 });
  await old.table('transactions').bulkAdd([
    { type: 'expense', amount: 12000, category: 'Food', description: 'Noodles', date: '2026-05-02', createdAt: 1 },
    { type: 'income', amount: 4100000, category: 'Salary', description: '', date: '2026-05-01', createdAt: 2 },
  ]);
  await old.table('budgets').bulkAdd([
    { month: '2026-05', amount: 1500000 },
    { month: '2026-06', amount: 1600000 },
  ]);
  old.close();
}

describe('upgrade from database v1', () => {
  it('keeps every record and stamps it with the old single currency', async () => {
    const name = 'migration-test-db';
    await Dexie.delete(name);
    await seedV1(name);

    const db = new ExpenseDB(name);
    await db.open();

    const tx = await db.transactions.orderBy('createdAt').toArray();
    expect(tx.map((t) => [t.amount, t.currency])).toEqual([
      [12000, 'KHR'],
      [4100000, 'KHR'],
    ]);

    const budgets = await db.budgets.orderBy('month').toArray();
    expect(budgets).toHaveLength(2);
    expect(budgets.every((b) => b.category === '' && b.currency === 'KHR')).toBe(true);
    // The new compound index finds migrated rows.
    expect(
      (await db.budgets.where('[month+category]').equals(['2026-06', '']).first())?.amount
    ).toBe(1600000);

    const settings = await db.settings.get(1);
    expect(settings).toMatchObject({
      darkMode: true,
      currency: 'KHR',
      defaultBudget: 2000000,
      defaultBudgetCurrency: 'KHR',
    });
    expect(settings?.rates?.KHR).toBeGreaterThan(0);
    expect(await db.recurring.count()).toBe(0);

    db.close();
    await Dexie.delete(name);
  });
});
