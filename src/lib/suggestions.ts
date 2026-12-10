import type { Transaction, TransactionType } from '@/types';

/**
 * Starter descriptions for the default categories, keyed by `type:category`.
 * A category the user created themselves has none, and fills up from their
 * own history instead.
 */
export const DEFAULT_SUGGESTIONS: Record<string, string[]> = {
  'expense:Food': ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Coffee', 'Lemon tea', 'Groceries'],
  'expense:Transport': ['Fuel', 'Taxi', 'Tuk-tuk', 'Bus', 'Parking'],
  'expense:Shopping': ['Clothes', 'Shoes', 'Household', 'Online order', 'Gift'],
  'expense:Entertainment': ['Movie', 'Games', 'Streaming', 'Night out', 'Trip'],
  'expense:Bills': ['Rent', 'Electricity', 'Water', 'Internet', 'Phone'],
  'expense:Healthcare': ['Pharmacy', 'Doctor', 'Dentist', 'Gym'],
  'income:Salary': ['Monthly salary', 'Overtime'],
  'income:Bonus': ['Year-end bonus', 'Commission'],
  'income:Investment': ['Interest', 'Dividend'],
};

const key = (s: string) => s.trim().toLowerCase();

/**
 * Descriptions to offer under the description field: what this user has
 * typed most often for the category first, then the starter list.
 */
export function descriptionSuggestions(
  type: TransactionType,
  category: string,
  history: Pick<Transaction, 'type' | 'category' | 'description' | 'createdAt'>[],
  limit = 8
): string[] {
  const used = new Map<string, { text: string; count: number; last: number }>();
  for (const t of history) {
    if (t.type !== type || t.category !== category) continue;
    const text = t.description.trim();
    if (!text) continue;
    const entry = used.get(key(text));
    if (entry) {
      entry.count += 1;
      if (t.createdAt > entry.last) {
        entry.last = t.createdAt;
        entry.text = text; // keep the most recent spelling
      }
    } else {
      used.set(key(text), { text, count: 1, last: t.createdAt });
    }
  }
  const own = [...used.values()]
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .map((e) => e.text);

  const out: string[] = [];
  const seen = new Set<string>();
  for (const text of [...own, ...(DEFAULT_SUGGESTIONS[`${type}:${category}`] ?? [])]) {
    if (seen.has(key(text))) continue;
    seen.add(key(text));
    out.push(text);
    if (out.length === limit) break;
  }
  return out;
}
