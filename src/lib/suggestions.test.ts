import { describe, it, expect } from 'vitest';
import { descriptionSuggestions } from './suggestions';

const tx = (description: string, createdAt = 0, category = 'Food', type: 'expense' | 'income' = 'expense') => ({
  type,
  category,
  description,
  createdAt,
});

describe('descriptionSuggestions', () => {
  it('offers the starter list for a default category', () => {
    expect(descriptionSuggestions('expense', 'Food', [])).toEqual([
      'Breakfast', 'Lunch', 'Dinner', 'Snack', 'Coffee', 'Lemon tea', 'Groceries',
    ]);
  });

  it('puts what the user types most often first, without duplicates', () => {
    const history = [tx('Noodles', 1), tx('noodles ', 2), tx('Lunch', 3), tx('Noodles', 4)];
    expect(descriptionSuggestions('expense', 'Food', history).slice(0, 3)).toEqual([
      'Noodles', 'Lunch', 'Breakfast',
    ]);
  });

  it('only learns from the same category and type', () => {
    const history = [tx('Fuel', 1, 'Transport'), tx('Refund', 2, 'Food', 'income')];
    expect(descriptionSuggestions('expense', 'Food', history)).not.toContain('Fuel');
    expect(descriptionSuggestions('expense', 'Food', history)).not.toContain('Refund');
  });

  it('fills a custom category from history alone and respects the limit', () => {
    expect(descriptionSuggestions('expense', 'Pets', [])).toEqual([]);
    const many = Array.from({ length: 12 }, (_, i) => tx(`Item ${i}`, i, 'Pets'));
    expect(descriptionSuggestions('expense', 'Pets', many)).toHaveLength(8);
  });
});
