import { format } from 'date-fns';
import { exportData, markBackedUp } from '@/db/repository';
import { downloadJSON } from './download';

export const BACKUP_REMINDER_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

/** Downloads a full JSON backup and records when it happened. */
export async function saveBackup(): Promise<void> {
  const data = await exportData();
  downloadJSON(`trackexpense-backup-${format(new Date(), 'yyyy-MM-dd')}.json`, data);
  await markBackedUp();
}

/** Whether to nudge the user to back up. */
export function backupIsDue(
  opts: {
    transactionCount: number;
    lastBackupAt?: number;
    snoozedUntil?: number;
  },
  now: number = Date.now()
): boolean {
  // A handful of entries is not worth interrupting anyone for.
  if (opts.transactionCount < 5) return false;
  if (opts.snoozedUntil != null && opts.snoozedUntil > now) return false;
  if (opts.lastBackupAt == null) return true;
  return now - opts.lastBackupAt > BACKUP_REMINDER_DAYS * DAY;
}

export function snoozeUntil(now: number = Date.now()): number {
  return now + BACKUP_SNOOZE_DAYS * DAY;
}
