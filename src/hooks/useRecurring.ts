import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import type { RecurringRule } from '@/types';

/** Repeating rules: active ones first, each group by next date. */
export function useRecurring() {
  const rules = useLiveQuery(() => db.recurring.toArray(), [], [] as RecurringRule[]);
  return useMemo(
    () =>
      [...rules].sort((a, b) =>
        a.active !== b.active ? (a.active ? -1 : 1) : a.nextDate < b.nextDate ? -1 : 1
      ),
    [rules]
  );
}
