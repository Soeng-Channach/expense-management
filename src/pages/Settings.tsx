import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ChevronRight,
  Coins,
  Download,
  FileSpreadsheet,
  Moon,
  Repeat,
  ShieldCheck,
  Tags,
  Trash2,
  Upload,
} from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dropdown } from '@/components/ui/Dropdown';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { currencySymbol } from '@/lib/format';
import { CURRENCIES, currencyChoices, currencyName, resolveRates } from '@/lib/currency';
import { useTheme } from '@/context/ThemeContext';
import { useSettings } from '@/hooks/useSettings';
import { useToast } from '@/context/ToastContext';
import { db } from '@/db/database';
import { importData, clearAllData, validateBackup } from '@/db/repository';
import { backupMessage, saveBackup } from '@/lib/backup';
import { transactionsToCSV } from '@/lib/csv';
import { downloadCSV, readFileAsText } from '@/lib/download';
import { isStoragePersistent, requestPersistentStorage } from '@/lib/storage';
import { cn } from '@/lib/cn';
import type { BackupFile } from '@/types';

const currencyOptions = (current: string) =>
  currencyChoices(current).map((c) => {
    const symbol = currencySymbol(c.code);
    return {
      value: c.code,
      label: c.code,
      description: c.name,
      leading: (
        <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-surface-muted px-1.5 text-sm font-semibold text-content">
          {symbol === c.code ? <Coins className="h-4 w-4 text-content-muted" /> : symbol}
        </span>
      ),
    };
  });

interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
}

function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
        checked ? 'bg-brand-600' : 'bg-border'
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200',
          checked ? 'translate-x-[1.375rem]' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

/** One editable "1 USD = n XXX" row. Saves when the field loses focus. */
function RateField({
  code,
  value,
  onSave,
}: {
  code: string;
  value: number;
  onSave: (rate: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  const commit = () => {
    const rate = parseFloat(text);
    if (Number.isFinite(rate) && rate > 0) {
      if (rate !== value) onSave(rate);
    } else {
      setText(String(value));
    }
  };

  return (
    <div className="flex items-center gap-3">
      <label htmlFor={`rate-${code}`} className="w-20 shrink-0 text-sm text-content-muted">
        1 USD =
      </label>
      <div className="flex-1">
        <Input
          id={`rate-${code}`}
          type="number"
          step="any"
          inputMode="decimal"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="tabular-nums"
        />
      </div>
      <span className="w-10 shrink-0 text-sm font-semibold text-content">{code}</span>
    </div>
  );
}

const rowLink =
  'flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium text-content transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40';

export function Settings() {
  const { darkMode, toggle } = useTheme();
  const { settings, update } = useSettings();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<BackupFile | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [persistent, setPersistent] = useState<boolean | null>(null);

  useEffect(() => {
    isStoragePersistent().then(setPersistent);
  }, []);

  const rates = resolveRates(settings.rates);

  const handleExport = async () => {
    try {
      const message = backupMessage(await saveBackup());
      if (message) toast(message, 'success');
    } catch {
      toast('Could not save the backup. Try again.', 'error');
    }
  };

  const handleExportCSV = async () => {
    const transactions = await db.transactions.toArray();
    if (transactions.length === 0) {
      toast('There are no transactions to export yet', 'info');
      return;
    }
    downloadCSV(
      `trackexpense-transactions-${format(new Date(), 'yyyy-MM-dd')}.csv`,
      transactionsToCSV(transactions)
    );
    toast('Spreadsheet saved to your downloads', 'success');
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    try {
      const parsed = JSON.parse(await readFileAsText(file));
      if (!validateBackup(parsed)) {
        toast('That file is not a TrackExpense backup', 'error');
        return;
      }
      setPendingImport(parsed);
    } catch {
      toast('That file could not be read. Pick a .json backup.', 'error');
    }
  };

  const runImport = async (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    setBusy(true);
    try {
      const added = await importData(pendingImport, mode);
      toast(
        mode === 'replace'
          ? `Restored ${added.transactions} transactions`
          : added.transactions + added.categories + added.budgets + added.recurring === 0
            ? 'Everything in that backup is already here'
            : `Added ${added.transactions} new transactions`,
        'success'
      );
    } catch {
      toast('Import failed. Your data was not changed.', 'error');
    } finally {
      setBusy(false);
      setPendingImport(null);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await clearAllData();
      toast('All data cleared', 'success');
    } finally {
      setBusy(false);
      setConfirmClear(false);
    }
  };

  const protect = async () => {
    const granted = await requestPersistentStorage();
    setPersistent(await isStoragePersistent());
    toast(
      granted
        ? 'Storage is now protected'
        : 'The browser did not allow it. Installing the app usually does.',
      granted ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-4">
      {/* Appearance */}
      <Card className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Moon className="h-5 w-5 text-content-muted" />
          <div>
            <p className="text-sm font-medium text-content">Dark mode</p>
            <p className="text-xs text-content-muted">Easier on the eyes at night</p>
          </div>
        </div>
        <Toggle checked={darkMode} onChange={toggle} label="Dark mode" />
      </Card>

      {/* Currency */}
      <Card>
        <CardHeader
          title="Currency"
          subtitle="Each transaction keeps the currency you entered it in. Totals and charts are shown in the display currency."
        />
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-content">Display currency</p>
            <p className="text-xs text-content-muted">{currencyName(settings.currency)}</p>
          </div>
          <div className="w-36">
            <Dropdown
              value={settings.currency}
              onChange={(next) => {
                if (next === settings.currency) return;
                update({ currency: next });
                toast(`Totals now shown in ${next}`, 'success');
              }}
              options={currencyOptions(settings.currency)}
              menuClassName="right-0 w-64"
            />
          </div>
        </div>

        <div className="mt-5 border-t border-border/70 pt-5">
          <p className="text-sm font-medium text-content">Exchange rates</p>
          <p className="mb-3 mt-0.5 text-xs text-content-muted">
            Used to add up amounts in different currencies. The app is offline, so
            update these yourself when rates move.
          </p>
          <div className="space-y-2.5">
            {CURRENCIES.filter((c) => c.code !== 'USD').map((c) => (
              <RateField
                key={c.code}
                code={c.code}
                value={rates[c.code]}
                onSave={(rate) => {
                  update({ rates: { ...rates, [c.code]: rate } });
                  toast(`${c.code} rate updated`, 'success');
                }}
              />
            ))}
          </div>
        </div>
      </Card>

      {/* Shortcuts (these pages are not in the mobile tab bar) */}
      <Card padded={false} className="p-3">
        <Link to="/categories" className={rowLink}>
          <Tags className="h-5 w-5 text-content-muted" />
          <span className="flex-1">Categories</span>
          <ChevronRight className="h-4 w-4 text-content-muted" />
        </Link>
        <Link to="/recurring" className={rowLink}>
          <Repeat className="h-5 w-5 text-content-muted" />
          <span className="flex-1">Repeating transactions</span>
          <ChevronRight className="h-4 w-4 text-content-muted" />
        </Link>
      </Card>

      {/* Data management */}
      <Card>
        <CardHeader
          title="Your data"
          subtitle={
            settings.lastBackupAt
              ? `Last backup: ${format(settings.lastBackupAt, 'MMM d, yyyy')}`
              : 'Stored only in this browser. No backup saved yet.'
          }
        />
        <div className="space-y-3">
          <Button fullWidth onClick={handleExport}>
            <Download className="h-4.5 w-4.5" /> Back up now
          </Button>
          <Button variant="secondary" fullWidth onClick={() => fileRef.current?.click()}>
            <Upload className="h-4.5 w-4.5" /> Restore from a backup file
          </Button>
          <Button variant="secondary" fullWidth onClick={handleExportCSV}>
            <FileSpreadsheet className="h-4.5 w-4.5" /> Export transactions as CSV
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFile}
          />
        </div>

        {persistent !== null && (
          <div className="mt-5 flex items-center gap-3 border-t border-border/70 pt-5">
            <ShieldCheck
              className={cn('h-5 w-5 shrink-0', persistent ? 'text-income' : 'text-content-muted')}
            />
            <p className="flex-1 text-sm text-content-muted">
              {persistent
                ? 'The browser will not clear this data to free up space.'
                : 'The browser may clear this data if the device runs low on space.'}
            </p>
            {!persistent && (
              <Button size="sm" variant="secondary" onClick={protect}>
                Protect
              </Button>
            )}
          </div>
        )}

        <div className="mt-5 border-t border-border/70 pt-5">
          <Button variant="ghost" fullWidth onClick={() => setConfirmClear(true)} className="text-expense hover:bg-expense/10 hover:text-expense">
            <Trash2 className="h-4.5 w-4.5" /> Clear all data
          </Button>
        </div>
      </Card>

      <p className="px-2 pb-2 text-center text-xs leading-relaxed text-content-muted">
        TrackExpense 1.1.0. No account, no servers, no tracking.
      </p>

      <Modal
        open={pendingImport !== null}
        onClose={() => !busy && setPendingImport(null)}
        title="Restore backup"
        footer={
          <div className="flex flex-col gap-2">
            <Button fullWidth onClick={() => runImport('merge')} loading={busy}>
              Add what is missing
            </Button>
            <Button variant="danger" fullWidth onClick={() => runImport('replace')} disabled={busy}>
              Replace everything
            </Button>
          </div>
        }
      >
        {pendingImport && (
          <div className="space-y-3 text-sm leading-relaxed text-content-muted">
            <p>
              This backup from{' '}
              <span className="font-semibold text-content">
                {pendingImport.exportedAt.slice(0, 10)}
              </span>{' '}
              holds{' '}
              <span className="font-semibold text-content">
                {pendingImport.data.transactions.length} transactions
              </span>
              .
            </p>
            <p>
              <span className="font-semibold text-content">Add what is missing</span>{' '}
              keeps everything on this device and only adds entries it does not
              have yet.
            </p>
            <p>
              <span className="font-semibold text-content">Replace everything</span>{' '}
              deletes what is on this device first. This cannot be undone.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all data?"
        message="This permanently deletes all transactions, budgets, repeating transactions and custom categories, and restores the defaults. This cannot be undone."
        confirmText="Clear everything"
        onConfirm={handleClear}
        onCancel={() => setConfirmClear(false)}
        loading={busy}
      />
    </div>
  );
}
