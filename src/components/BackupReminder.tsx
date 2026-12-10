import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ShieldAlert } from 'lucide-react';
import { db } from '@/db/database';
import { Button } from '@/components/ui/Button';
import { useSettings } from '@/hooks/useSettings';
import { useToast } from '@/context/ToastContext';
import {
  backupIsDue,
  backupMessage,
  saveBackup,
  snoozeUntil,
  BACKUP_SNOOZE_DAYS,
} from '@/lib/backup';

/**
 * Data lives only in this browser, so losing the device (or clearing site
 * data) loses everything. This nudges for a backup file once a month.
 */
export function BackupReminder() {
  const { settings, update } = useSettings();
  const { toast } = useToast();
  const count = useLiveQuery(() => db.transactions.count(), [], 0);
  const [busy, setBusy] = useState(false);

  const due = backupIsDue({
    transactionCount: count,
    lastBackupAt: settings.lastBackupAt,
    snoozedUntil: settings.backupSnoozedUntil,
  });
  if (!due) return null;

  const backUp = async () => {
    setBusy(true);
    try {
      const message = backupMessage(await saveBackup());
      if (message) toast(message, 'success');
    } catch {
      toast('Could not save the backup. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent-500/40 bg-accent-100/60 p-4 dark:bg-accent-500/10 sm:flex-row sm:items-center">
      <ShieldAlert className="h-5 w-5 shrink-0 text-accent-700 dark:text-accent-400" />
      <p className="flex-1 text-sm text-content">
        <span className="font-semibold">
          {settings.lastBackupAt ? 'Your last backup is over a month old.' : 'You have no backup yet.'}
        </span>{' '}
        Your {count} transactions exist only in this browser.
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={backUp} loading={busy}>
          Back up now
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => update({ backupSnoozedUntil: snoozeUntil() })}
        >
          Remind me in {BACKUP_SNOOZE_DAYS} days
        </Button>
      </div>
    </div>
  );
}
