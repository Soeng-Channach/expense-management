import { format } from 'date-fns';
import { exportData, markBackedUp } from '@/db/repository';
import { downloadJSON } from './download';

export const BACKUP_REMINDER_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export type BackupOutcome = 'shared' | 'downloaded' | 'cancelled';

/**
 * Backs up everything to one JSON file. On a phone this opens the share
 * sheet, so the file can go straight to Telegram, Drive or email and no longer
 * sits on the same device as the data. Elsewhere it downloads the file.
 * The backup time is only recorded when the file actually left the app.
 */
export async function saveBackup(): Promise<BackupOutcome> {
  const data = await exportData();
  const name = `trackexpense-backup-${format(new Date(), 'yyyy-MM-dd')}.json`;
  const file = new File([JSON.stringify(data, null, 2)], name, {
    type: 'application/json',
  });

  if (canShareFiles(file)) {
    try {
      await navigator.share({ files: [file], title: 'TrackExpense backup' });
      await markBackedUp();
      return 'shared';
    } catch (err) {
      // Closing the share sheet is a choice, not a failure.
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Anything else (blocked, unsupported type…): fall back to a download.
    }
  }
  downloadJSON(name, data);
  await markBackedUp();
  return 'downloaded';
}

function canShareFiles(file: File): boolean {
  try {
    return (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}

/** What to tell the user after `saveBackup`; null when they cancelled. */
export function backupMessage(outcome: BackupOutcome): string | null {
  if (outcome === 'shared') return 'Backup sent';
  if (outcome === 'downloaded') return 'Backup saved to your downloads';
  return null;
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
