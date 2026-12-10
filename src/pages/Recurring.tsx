import { useState } from 'react';
import { Pause, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { useRecurring } from '@/hooks/useRecurring';
import { useCategories } from '@/hooks/useCategories';
import { useToast } from '@/context/ToastContext';
import { useTransactionModal } from '@/context/TransactionModalContext';
import { setRecurringActive, deleteRecurring, processRecurring } from '@/db/repository';
import { FREQUENCY_LABEL } from '@/lib/recurring';
import { formatDateLabel } from '@/lib/date';
import { formatCurrency } from '@/lib/format';
import { getIcon } from '@/lib/icons';
import { cn } from '@/lib/cn';
import type { RecurringRule } from '@/types';

const iconButton =
  'rounded-lg p-2 text-content-muted transition hover:bg-surface-muted hover:text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40';

export function Recurring() {
  const rules = useRecurring();
  const { lookup } = useCategories();
  const { toast } = useToast();
  const { openAdd } = useTransactionModal();
  const [pendingDelete, setPendingDelete] = useState<RecurringRule | null>(null);

  const toggle = async (rule: RecurringRule) => {
    if (rule.id == null) return;
    await setRecurringActive(rule.id, !rule.active);
    // A rule resumed on its due date is recorded straight away.
    if (!rule.active) await processRecurring();
    toast(rule.active ? 'Paused' : 'Resumed', 'success');
  };

  const confirmDelete = async () => {
    if (pendingDelete?.id == null) return;
    await deleteRecurring(pendingDelete.id);
    setPendingDelete(null);
    toast('Repeating transaction removed', 'success');
  };

  const status = (rule: RecurringRule) => {
    if (!rule.active) {
      return rule.endDate && rule.nextDate > rule.endDate ? 'finished' : 'paused';
    }
    return `next on ${formatDateLabel(rule.nextDate)}`;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Repeating transactions"
          subtitle="Rent, salary, subscriptions. Recorded for you when they come due."
          action={
            <Button size="sm" onClick={() => openAdd('expense', 'monthly')}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          }
        />
        {rules.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="Nothing repeats yet"
            description="Add a transaction and choose how often it repeats. The app records it on each due date."
            compact
          />
        ) : (
          <ul className="divide-y divide-border/70">
            {rules.map((rule) => {
              const cat = lookup.get(`${rule.type}:${rule.category}`);
              const Icon = getIcon(cat?.icon);
              const color = cat?.color ?? '#94a3b8';
              return (
                <li
                  key={rule.id}
                  className={cn('flex items-center gap-3 py-3', !rule.active && 'opacity-60')}
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${color}1f`, color }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-content">
                      {rule.description || rule.category}
                    </span>
                    <span className="block truncate text-xs text-content-muted">
                      {FREQUENCY_LABEL[rule.frequency]}, {status(rule)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'figure shrink-0 text-sm',
                      rule.type === 'income' ? 'text-income' : 'text-content'
                    )}
                  >
                    {formatCurrency(
                      rule.type === 'income' ? rule.amount : -rule.amount,
                      rule.currency,
                      { signed: true }
                    )}
                  </span>
                  <span className="flex shrink-0">
                    <button
                      className={iconButton}
                      onClick={() => toggle(rule)}
                      aria-label={rule.active ? 'Pause' : 'Resume'}
                    >
                      {rule.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      className={iconButton}
                      onClick={() => setPendingDelete(rule)}
                      aria-label="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Stop repeating?"
        message={`"${
          pendingDelete?.description || pendingDelete?.category
        }" will no longer be recorded automatically. Transactions already recorded stay.`}
        confirmText="Remove"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
