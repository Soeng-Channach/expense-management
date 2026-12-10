import Dexie, { type Table } from 'dexie';
import type {
  Transaction,
  Category,
  Budget,
  Settings,
  RecurringRule,
} from '@/types';
import { RATE_PER_USD } from '@/lib/currency';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './seed';

/**
 * Offline-first database backed by IndexedDB via Dexie.
 * Everything lives on the device — there is no backend or sync.
 */
export class ExpenseDB extends Dexie {
  transactions!: Table<Transaction, number>;
  categories!: Table<Category, number>;
  budgets!: Table<Budget, number>;
  settings!: Table<Settings, number>;
  recurring!: Table<RecurringRule, number>;

  constructor(name = 'track-expense-db') {
    super(name);

    this.version(1).stores({
      // ++id => auto-increment PK; remaining fields are secondary indexes
      transactions: '++id, type, category, date, createdAt',
      categories: '++id, type, &[name+type]',
      budgets: '++id, &month',
      settings: '++id',
    });

    // v2: every amount carries its own currency, budgets can target a
    // category, and repeating transactions get their own table.
    this.version(2)
      .stores({
        transactions: '++id, type, category, date, createdAt, recurringId',
        budgets: '++id, &[month+category], month',
        recurring: '++id, nextDate',
      })
      .upgrade(async (tx) => {
        const settings = (await tx.table('settings').get(1)) as Settings | undefined;
        // Before v2 all amounts were implicitly in the single app currency.
        const currency = settings?.currency ?? DEFAULT_SETTINGS.currency;
        await tx
          .table('transactions')
          .toCollection()
          .modify((t: Transaction) => {
            if (!t.currency) t.currency = currency;
          });
        await tx
          .table('budgets')
          .toCollection()
          .modify((b: Budget) => {
            if (b.category == null) b.category = '';
            if (!b.currency) b.currency = currency;
          });
        if (settings) {
          await tx.table('settings').update(1, {
            rates: settings.rates ?? { ...RATE_PER_USD },
            defaultBudgetCurrency: settings.defaultBudgetCurrency ?? currency,
          });
        }
      });

    // Seed defaults the first time the database is created.
    this.on('populate', () => this.seedDefaults());
  }

  private async seedDefaults() {
    await this.categories.bulkAdd(DEFAULT_CATEGORIES as Category[]);
    await this.settings.add({ ...DEFAULT_SETTINGS, id: 1 } as Settings);
  }
}

export const db = new ExpenseDB();

/**
 * Ensures a settings row always exists (covers databases created before the
 * settings table, or a wiped settings store). Safe to call on every boot.
 */
export async function ensureSettings(): Promise<Settings> {
  const existing = await db.settings.get(1);
  if (existing) return existing;
  const created: Settings = { ...DEFAULT_SETTINGS, id: 1 };
  await db.settings.put(created);
  return created;
}
