import { db, ensureSettings } from './database';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './seed';
import { roundMoney } from '@/lib/currency';
import { dueOccurrences, nextOccurrence } from '@/lib/recurring';
import { todayISO } from '@/lib/date';
import type {
  Transaction,
  Category,
  Budget,
  Settings,
  RecurringRule,
  RecurringFrequency,
  TransactionType,
  BackupFile,
} from '@/types';

export const BACKUP_VERSION = 2;

/* ----------------------------- Transactions ----------------------------- */

export async function addTransaction(
  input: Omit<Transaction, 'id' | 'createdAt'>
): Promise<number> {
  return db.transactions.add({
    ...input,
    amount: roundMoney(input.amount, input.currency),
    createdAt: Date.now(),
  });
}

export async function updateTransaction(
  id: number,
  changes: Partial<Omit<Transaction, 'id'>>
): Promise<number> {
  return db.transactions.update(id, changes);
}

export async function deleteTransaction(id: number): Promise<void> {
  await db.transactions.delete(id);
}

/* ------------------------------ Categories ------------------------------ */

export async function addCategory(input: Omit<Category, 'id'>): Promise<number> {
  return db.categories.add(input as Category);
}

export async function updateCategory(
  id: number,
  changes: Partial<Omit<Category, 'id'>>
): Promise<void> {
  await db.transaction(
    'rw',
    db.categories,
    db.transactions,
    db.budgets,
    db.recurring,
    async () => {
      const before = await db.categories.get(id);
      await db.categories.update(id, changes);
      // Keep denormalized category names in sync on rename.
      const name = changes.name;
      if (!before || !name || name === before.name) return;
      await db.transactions
        .where('category')
        .equals(before.name)
        .and((t) => t.type === before.type)
        .modify({ category: name });
      await db.recurring
        .filter((r) => r.category === before.name && r.type === before.type)
        .modify({ category: name });
      if (before.type === 'expense') {
        await db.budgets
          .filter((b) => b.category === before.name)
          .modify({ category: name });
      }
    }
  );
}

export async function deleteCategory(id: number): Promise<void> {
  await db.categories.delete(id);
}

/* ------------------------------- Budgets -------------------------------- */

/**
 * Upsert a budget for a `yyyy-MM` month. `category` is an expense category
 * name, or `''` (the default) for the overall monthly budget.
 */
export async function setBudget(
  month: string,
  amount: number,
  currency: string,
  category = ''
): Promise<void> {
  const value = roundMoney(amount, currency);
  await db.transaction('rw', db.budgets, async () => {
    const existing = await db.budgets
      .where('[month+category]')
      .equals([month, category])
      .first();
    if (existing?.id != null) {
      await db.budgets.update(existing.id, { amount: value, currency });
    } else {
      await db.budgets.add({ month, category, amount: value, currency });
    }
  });
}

export async function deleteBudget(id: number): Promise<void> {
  await db.budgets.delete(id);
}

/**
 * Copies every budget from one month to another, skipping any the target
 * month already has. Returns how many were copied.
 */
export async function copyBudgets(from: string, to: string): Promise<number> {
  return db.transaction('rw', db.budgets, async () => {
    const source = await db.budgets.where('month').equals(from).toArray();
    const taken = new Set(
      (await db.budgets.where('month').equals(to).toArray()).map((b) => b.category)
    );
    const copies: Budget[] = source
      .filter((b) => !taken.has(b.category))
      .map((b) => ({
        month: to,
        category: b.category,
        amount: b.amount,
        currency: b.currency,
      }));
    if (copies.length) await db.budgets.bulkAdd(copies);
    return copies.length;
  });
}

/**
 * Sets (or with `null`, clears) the budget used by every month that has no
 * amount of its own. When `month` is given, that month's own overall budget is
 * removed so it follows the new every-month amount too.
 */
export async function setDefaultBudget(
  amount: number | null,
  currency: string,
  month?: string
): Promise<void> {
  await ensureSettings();
  await db.transaction('rw', db.settings, db.budgets, async () => {
    await db.settings.update(1, {
      defaultBudget: amount == null ? undefined : roundMoney(amount, currency),
      defaultBudgetCurrency: amount == null ? undefined : currency,
    });
    if (month) {
      await db.budgets.where('[month+category]').equals([month, '']).delete();
    }
  });
}

/* ------------------------------ Recurring ------------------------------- */

export interface RecurringInput {
  type: TransactionType;
  amount: number;
  currency: string;
  category: string;
  description: string;
  frequency: RecurringFrequency;
  startDate: string;
  endDate?: string;
}

/**
 * Creates a repeating rule and records every occurrence that is already due,
 * including the start date itself.
 */
export async function addRecurring(
  input: RecurringInput,
  today: string = todayISO()
): Promise<number> {
  const id = await db.recurring.add({
    ...input,
    amount: roundMoney(input.amount, input.currency),
    nextDate: input.startDate,
    active: true,
    createdAt: Date.now(),
  });
  await processRecurring(today);
  return id;
}

export async function updateRecurring(
  id: number,
  changes: Partial<Omit<RecurringRule, 'id'>>
): Promise<void> {
  await db.recurring.update(id, changes);
}

/** Pausing keeps the rule; resuming skips the occurrences missed meanwhile. */
export async function setRecurringActive(
  id: number,
  active: boolean,
  today: string = todayISO()
): Promise<void> {
  const rule = await db.recurring.get(id);
  if (!rule) return;
  const changes: Partial<RecurringRule> = { active };
  if (active && rule.nextDate < today) {
    const [next] = dueOccurrences(rule.startDate, rule.frequency, today, '9999-12-31', 1);
    changes.nextDate = next;
  }
  await db.recurring.update(id, changes);
}

/** Removes the rule. Transactions it already recorded are kept. */
export async function deleteRecurring(id: number): Promise<void> {
  await db.recurring.delete(id);
}

/**
 * Records every occurrence that has come due and moves each rule forward.
 * Runs in one transaction, so calling it twice (React StrictMode, two tabs)
 * never records an occurrence twice. Returns how many transactions were added.
 */
export async function processRecurring(today: string = todayISO()): Promise<number> {
  return db.transaction('rw', db.recurring, db.transactions, async () => {
    const due = await db.recurring.where('nextDate').belowOrEqual(today).toArray();
    let created = 0;
    for (const rule of due) {
      if (!rule.active || rule.id == null) continue;
      const until = rule.endDate && rule.endDate < today ? rule.endDate : today;
      const dates = dueOccurrences(rule.startDate, rule.frequency, rule.nextDate, until);
      const now = Date.now();
      if (dates.length) {
        await db.transactions.bulkAdd(
          dates.map((date, i) => ({
            type: rule.type,
            amount: rule.amount,
            currency: rule.currency,
            category: rule.category,
            description: rule.description,
            date,
            createdAt: now + i,
            recurringId: rule.id,
          }))
        );
        created += dates.length;
      }
      const last = dates.length ? dates[dates.length - 1] : undefined;
      const nextDate = last
        ? nextOccurrence(rule.startDate, rule.frequency, last)
        : rule.nextDate;
      const finished = rule.endDate != null && nextDate > rule.endDate;
      await db.recurring.update(rule.id, { nextDate, active: !finished });
    }
    return created;
  });
}

/* ------------------------------- Settings ------------------------------- */

export async function updateSettings(
  changes: Partial<Omit<Settings, 'id'>>
): Promise<void> {
  await ensureSettings();
  await db.settings.update(1, changes);
}

/* --------------------------- Backup / Restore --------------------------- */

export async function exportData(): Promise<BackupFile> {
  const [transactions, categories, budgets, settings, recurring] = await Promise.all([
    db.transactions.toArray(),
    db.categories.toArray(),
    db.budgets.toArray(),
    db.settings.toArray(),
    db.recurring.toArray(),
  ]);
  return {
    app: 'track-expense',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: { transactions, categories, budgets, settings, recurring },
  };
}

/** Remembers that a backup was just saved (drives the backup reminder). */
export async function markBackedUp(at: number = Date.now()): Promise<void> {
  await updateSettings({ lastBackupAt: at, backupSnoozedUntil: undefined });
}

function isTransactionType(v: unknown): v is TransactionType {
  return v === 'income' || v === 'expense';
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isOptionalString(v: unknown): boolean {
  return v === undefined || typeof v === 'string';
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isValidTransaction(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false;
  const t = v as Record<string, unknown>;
  return (
    isTransactionType(t.type) &&
    isFiniteNumber(t.amount) &&
    isOptionalString(t.currency) &&
    typeof t.category === 'string' &&
    typeof t.description === 'string' &&
    typeof t.date === 'string' &&
    isFiniteNumber(t.createdAt)
  );
}

function isValidCategory(v: unknown): v is Category {
  if (!v || typeof v !== 'object') return false;
  const c = v as Record<string, unknown>;
  return typeof c.name === 'string' && c.name.length > 0 && isTransactionType(c.type);
}

function isValidBudget(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false;
  const b = v as Record<string, unknown>;
  return (
    typeof b.month === 'string' &&
    /^\d{4}-\d{2}$/.test(b.month) &&
    isFiniteNumber(b.amount) &&
    isOptionalString(b.category) &&
    isOptionalString(b.currency)
  );
}

function isValidSettings(v: unknown): v is Settings {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return typeof s.darkMode === 'boolean' && typeof s.currency === 'string';
}

function isValidRecurring(v: unknown): v is RecurringRule {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return (
    isTransactionType(r.type) &&
    isFiniteNumber(r.amount) &&
    typeof r.currency === 'string' &&
    typeof r.category === 'string' &&
    typeof r.description === 'string' &&
    (r.frequency === 'weekly' || r.frequency === 'monthly' || r.frequency === 'yearly') &&
    typeof r.startDate === 'string' &&
    ISO_DATE.test(r.startDate) &&
    typeof r.nextDate === 'string' &&
    ISO_DATE.test(r.nextDate) &&
    (r.endDate === undefined || (typeof r.endDate === 'string' && ISO_DATE.test(r.endDate))) &&
    typeof r.active === 'boolean'
  );
}

/**
 * Type-guards an unknown value as a restorable backup. Because importing can
 * *replace all local data*, this validates every record's shape — not just the
 * envelope — so a malformed file can never overwrite good data with garbage.
 * Backups from a newer app version (higher `version`) are rejected. Older
 * (version 1) backups are accepted; `normalizeBackup` fills in what they lack.
 */
export function validateBackup(value: unknown): value is BackupFile {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<BackupFile>;
  if (v.app !== 'track-expense') return false;
  if (typeof v.version !== 'number' || v.version > BACKUP_VERSION) return false;
  if (!v.data || typeof v.data !== 'object') return false;
  const { transactions, categories, budgets, settings, recurring } = v.data;
  if (
    !Array.isArray(transactions) ||
    !Array.isArray(categories) ||
    !Array.isArray(budgets)
  ) {
    return false;
  }
  if (settings !== undefined && !Array.isArray(settings)) return false;
  if (recurring !== undefined && !Array.isArray(recurring)) return false;
  return (
    transactions.every(isValidTransaction) &&
    categories.every(isValidCategory) &&
    budgets.every(isValidBudget) &&
    (settings === undefined || settings.every(isValidSettings)) &&
    (recurring === undefined || recurring.every(isValidRecurring))
  );
}

/**
 * Brings a validated backup up to the current shape. Version 1 files had one
 * app-wide currency, so their amounts are stamped with that currency.
 */
export function normalizeBackup(backup: BackupFile): BackupFile {
  const { transactions, categories, budgets, settings, recurring } = backup.data;
  const currency = settings?.[0]?.currency ?? DEFAULT_SETTINGS.currency;
  return {
    ...backup,
    version: BACKUP_VERSION,
    data: {
      transactions: transactions.map((t) => ({ ...t, currency: t.currency || currency })),
      categories,
      budgets: budgets.map((b) => ({
        ...b,
        category: b.category ?? '',
        currency: b.currency || currency,
      })),
      settings: (settings ?? []).map((s) => ({
        ...s,
        defaultBudgetCurrency: s.defaultBudgetCurrency ?? s.currency,
      })),
      recurring: recurring ?? [],
    },
  };
}

export interface ImportResult {
  transactions: number;
  categories: number;
  budgets: number;
  recurring: number;
}

const txKey = (t: Transaction) =>
  [t.date, t.type, t.category, t.description, t.amount, t.currency, t.createdAt].join('\u0001');
const ruleKey = (r: RecurringRule) =>
  [r.type, r.category, r.description, r.amount, r.currency, r.frequency, r.startDate].join('\u0001');

const withoutId = <T extends { id?: number }>(row: T): T => {
  const copy = { ...row };
  delete copy.id;
  return copy;
};

/**
 * Restores a backup inside a single transaction, so a failure leaves local
 * data untouched.
 *
 * - `replace` wipes everything and loads the backup as-is.
 * - `merge` keeps local data and adds only what is missing: transactions that
 *   are not already present, categories with a new name, budgets for months /
 *   categories that have none, and repeating rules not seen before. Local
 *   settings are kept.
 *
 * Returns how many records were added.
 */
export async function importData(
  backup: BackupFile,
  mode: 'replace' | 'merge' = 'replace'
): Promise<ImportResult> {
  const { transactions, categories, budgets, settings, recurring = [] } =
    normalizeBackup(backup).data;
  return db.transaction(
    'rw',
    [db.transactions, db.categories, db.budgets, db.settings, db.recurring],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.transactions.clear(),
          db.categories.clear(),
          db.budgets.clear(),
          db.settings.clear(),
          db.recurring.clear(),
        ]);
        if (transactions.length) await db.transactions.bulkAdd(transactions);
        if (categories.length) await db.categories.bulkAdd(categories);
        if (budgets.length) await db.budgets.bulkAdd(budgets);
        if (recurring.length) await db.recurring.bulkAdd(recurring);
        await db.settings.bulkAdd(
          settings.length ? settings : [{ ...DEFAULT_SETTINGS, id: 1 }]
        );
        return {
          transactions: transactions.length,
          categories: categories.length,
          budgets: budgets.length,
          recurring: recurring.length,
        };
      }

      // Repeating rules first: imported rules get new ids, and the
      // transactions they generated must point at those new ids.
      const localRules = await db.recurring.toArray();
      const ruleIdByKey = new Map(localRules.map((r) => [ruleKey(r), r.id!]));
      const ruleIdMap = new Map<number, number>();
      let addedRules = 0;
      for (const rule of recurring) {
        let localId = ruleIdByKey.get(ruleKey(rule));
        if (localId == null) {
          localId = await db.recurring.add(withoutId(rule));
          ruleIdByKey.set(ruleKey(rule), localId);
          addedRules += 1;
        }
        if (rule.id != null) ruleIdMap.set(rule.id, localId);
      }

      const seenTx = new Set((await db.transactions.toArray()).map(txKey));
      const newTx: Transaction[] = [];
      for (const t of transactions) {
        const key = txKey(t);
        if (seenTx.has(key)) continue;
        seenTx.add(key);
        const copy = withoutId(t);
        if (copy.recurringId != null) copy.recurringId = ruleIdMap.get(copy.recurringId);
        if (copy.recurringId == null) delete copy.recurringId;
        newTx.push(copy);
      }
      if (newTx.length) await db.transactions.bulkAdd(newTx);

      const seenCat = new Set(
        (await db.categories.toArray()).map((c) => `${c.type}:${c.name}`)
      );
      const newCats = categories
        .filter((c) => !seenCat.has(`${c.type}:${c.name}`))
        .map(withoutId);
      if (newCats.length) await db.categories.bulkAdd(newCats);

      const seenBudget = new Set(
        (await db.budgets.toArray()).map((b) => `${b.month}:${b.category}`)
      );
      const newBudgets = budgets
        .filter((b) => !seenBudget.has(`${b.month}:${b.category}`))
        .map(withoutId);
      if (newBudgets.length) await db.budgets.bulkAdd(newBudgets);

      return {
        transactions: newTx.length,
        categories: newCats.length,
        budgets: newBudgets.length,
        recurring: addedRules,
      };
    }
  );
}

/** Wipes all transactions/budgets and restores factory category + settings. */
export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.transactions, db.categories, db.budgets, db.settings, db.recurring],
    async () => {
      await Promise.all([
        db.transactions.clear(),
        db.categories.clear(),
        db.budgets.clear(),
        db.settings.clear(),
        db.recurring.clear(),
      ]);
      await db.categories.bulkAdd(DEFAULT_CATEGORIES as Category[]);
      await db.settings.add({ ...DEFAULT_SETTINGS, id: 1 } as Settings);
    }
  );
}
