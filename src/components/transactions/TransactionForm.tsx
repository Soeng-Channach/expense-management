import { useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useForm } from 'react-hook-form';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Input } from '@/components/ui/Input';
import { Dropdown } from '@/components/ui/Dropdown';
import { CategoryPicker } from './CategoryPicker';
import { useCategories } from '@/hooks/useCategories';
import { useToast } from '@/context/ToastContext';
import { currencySymbol } from '@/lib/format';
import { currencyChoices, currencyDecimals, isOffered, roundMoney } from '@/lib/currency';
import { FREQUENCY_LABEL } from '@/lib/recurring';
import {
  getLastCurrency,
  setLastCurrency,
  getLastCategory,
  setLastCategory,
  requestPersistentStorage,
} from '@/lib/storage';
import { descriptionSuggestions } from '@/lib/suggestions';
import { db } from '@/db/database';
import { todayISO, yesterdayISO } from '@/lib/date';
import { cn } from '@/lib/cn';
import { addTransaction, updateTransaction, addRecurring } from '@/db/repository';
import { budgetAlertsFor, budgetAlertMessage } from '@/db/alerts';
import type { Transaction, TransactionType, RecurringFrequency } from '@/types';

export const TRANSACTION_FORM_ID = 'transaction-form';

export type RepeatChoice = RecurringFrequency | 'none';

interface FormValues {
  type: TransactionType;
  amount: string;
  currency: string;
  category: string;
  description: string;
  date: string;
  repeat: RepeatChoice;
}

interface TransactionFormProps {
  transaction?: Transaction | null;
  defaultType?: TransactionType;
  /** Display currency; used when there is no previous entry to go by. */
  currency?: string;
  defaultRepeat?: RepeatChoice;
  onSuccess: () => void;
}

const REPEAT_OPTIONS: { value: RepeatChoice; label: string }[] = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'weekly', label: FREQUENCY_LABEL.weekly },
  { value: 'monthly', label: FREQUENCY_LABEL.monthly },
  { value: 'yearly', label: FREQUENCY_LABEL.yearly },
];

const chipClass = (active: boolean) =>
  cn(
    'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
    active
      ? 'border-brand-800 bg-brand-800 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-brand-950'
      : 'border-border bg-surface text-content-muted hover:border-brand-400 hover:text-content'
  );

function initialCurrency(fallback: string): string {
  const last = getLastCurrency();
  if (last && isOffered(last)) return last;
  return isOffered(fallback) ? fallback : 'USD';
}

export function TransactionForm({
  transaction,
  defaultType = 'expense',
  currency = 'USD',
  defaultRepeat = 'none',
  onSuccess,
}: TransactionFormProps) {
  const { byType } = useCategories();
  const { toast } = useToast();
  const isEdit = transaction?.id != null;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      type: transaction?.type ?? defaultType,
      amount: transaction ? String(transaction.amount) : '',
      currency: transaction?.currency ?? initialCurrency(currency),
      category: transaction?.category ?? '',
      description: transaction?.description ?? '',
      date: transaction?.date ?? todayISO(),
      repeat: defaultRepeat,
    },
  });

  const type = watch('type');
  const selectedCurrency = watch('currency');
  const selectedCategory = watch('category');
  const repeat = watch('repeat');
  const description = watch('description');
  const date = watch('date');
  // A transaction keeps its category name even after that category is
  // deleted; keep it selectable so editing the amount does not re-file it.
  const options = useMemo(() => {
    const list = byType[type];
    const kept = transaction?.category;
    if (!kept || transaction?.type !== type || list.some((c) => c.name === kept)) {
      return list;
    }
    return [...list, { name: kept, type }];
  }, [byType, type, transaction]);
  const decimals = currencyDecimals(selectedCurrency);

  // One-tap descriptions: the user's own most-used ones, then starters.
  const history = useLiveQuery(
    () =>
      selectedCategory
        ? db.transactions.where('category').equals(selectedCategory).toArray()
        : [],
    [selectedCategory],
    []
  );
  const suggestions = useMemo(
    () => descriptionSuggestions(type, selectedCategory, history),
    [type, selectedCategory, history]
  );

  // Ensure a valid category is always selected for the active type.
  useEffect(() => {
    if (!options.length) return;
    const exists = options.some((c) => c.name === selectedCategory);
    if (exists) return;
    // Start from the category used last time; it is usually the right one.
    const last = getLastCategory(type);
    setValue(
      'category',
      options.some((c) => c.name === last) ? (last as string) : options[0].name
    );
  }, [type, options, selectedCategory, setValue]);

  const onSubmit = async (values: FormValues) => {
    const payload = {
      type: values.type,
      amount: roundMoney(parseFloat(values.amount), values.currency),
      currency: values.currency,
      category: values.category,
      description: values.description.trim(),
      date: values.date,
    };
    try {
      if (transaction?.id != null) {
        await updateTransaction(transaction.id, payload);
        toast('Transaction updated', 'success');
      } else {
        if (values.repeat === 'none') {
          await addTransaction(payload);
          toast('Transaction added', 'success');
        } else {
          const { date, ...rest } = payload;
          await addRecurring({ ...rest, frequency: values.repeat, startDate: date });
          toast(`Added. Repeats ${FREQUENCY_LABEL[values.repeat].toLowerCase()}`, 'success');
        }
        setLastCurrency(values.currency);
        setLastCategory(values.type, values.category);
        void requestPersistentStorage();
        if (payload.type === 'expense') {
          for (const alert of await budgetAlertsFor(payload)) {
            toast(budgetAlertMessage(alert), alert.level === 'over' ? 'error' : 'info');
          }
        }
      }
      onSuccess();
    } catch {
      toast('Could not save the transaction. Try again.', 'error');
    }
  };

  return (
    <form
      id={TRANSACTION_FORM_ID}
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
    >
      <SegmentedControl<TransactionType>
        value={type}
        onChange={(v) => setValue('type', v)}
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
        ]}
      />

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <label htmlFor="amount" className="text-sm font-medium text-content-muted">
            Amount
          </label>
          <SegmentedControl<string>
            size="sm"
            className="w-auto"
            ariaLabel="Currency"
            value={selectedCurrency}
            onChange={(v) => setValue('currency', v)}
            options={currencyChoices(transaction?.currency).map((c) => ({
              value: c.code,
              label: c.code,
            }))}
          />
        </div>
        <Input
          id="amount"
          type="number"
          // "any": the browser must not block saving an older entry that has
          // more decimals than the currency uses; amounts are rounded on save.
          step="any"
          inputMode={decimals === 0 ? 'numeric' : 'decimal'}
          // Focusing the first field of a dialog the user opened is expected
          // ARIA dialog behaviour, so autoFocus is intentional here.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          prefix={currencySymbol(selectedCurrency)}
          placeholder={decimals === 0 ? '0' : '0.00'}
          className="figure h-14 text-2xl"
          error={errors.amount?.message}
          {...register('amount', {
            required: 'Enter an amount',
            validate: (v) =>
              (parseFloat(v) > 0 && Number.isFinite(parseFloat(v))) ||
              'Amount must be greater than 0',
          })}
        />
      </div>

      <CategoryPicker
        categories={options}
        value={selectedCategory}
        onChange={(name) => setValue('category', name, { shouldDirty: true })}
      />

      <div>
        <Input
          label="Description"
          placeholder={type === 'income' ? 'e.g. December salary' : 'e.g. Lunch with team'}
          maxLength={120}
          {...register('description')}
        />
        {suggestions.length > 0 && (
          <div
            className="mt-2 flex flex-wrap gap-2"
            role="group"
            aria-label="Suggested descriptions"
          >
            {suggestions.map((text) => {
              const active = description.trim().toLowerCase() === text.toLowerCase();
              return (
                <button
                  key={text}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setValue('description', active ? '' : text, { shouldDirty: true })
                  }
                  className={chipClass(active)}
                >
                  {text}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <label htmlFor="date" className="text-sm font-medium text-content-muted">
            {repeat === 'none' ? 'Date' : 'Starts on'}
          </label>
          <div className="flex gap-2">
            {[
              { label: 'Today', value: todayISO() },
              { label: 'Yesterday', value: yesterdayISO() },
            ].map((day) => (
              <button
                key={day.label}
                type="button"
                aria-pressed={date === day.value}
                onClick={() => setValue('date', day.value, { shouldDirty: true })}
                className={chipClass(date === day.value)}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>
        <div className={isEdit ? undefined : 'grid grid-cols-2 gap-3'}>
          <Input
            id="date"
            type="date"
            max={todayISO()}
            error={errors.date?.message}
            {...register('date', { required: 'Pick a date' })}
          />
          {!isEdit && (
            <Dropdown
              value={repeat}
              onChange={(v) => setValue('repeat', v as RepeatChoice)}
              options={REPEAT_OPTIONS}
            />
          )}
        </div>
      </div>

      {/* Hidden submit allows Enter-to-submit; the visible button lives in the modal footer. */}
      <button type="submit" className="hidden" disabled={isSubmitting} aria-hidden />
    </form>
  );
}
