import { useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useForm, Controller } from 'react-hook-form';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Input } from '@/components/ui/Input';
import { Dropdown } from '@/components/ui/Dropdown';
import { useCategories } from '@/hooks/useCategories';
import { useToast } from '@/context/ToastContext';
import { currencySymbol } from '@/lib/format';
import { CURRENCIES, currencyDecimals, roundMoney } from '@/lib/currency';
import { FREQUENCY_LABEL } from '@/lib/recurring';
import { getLastCurrency, setLastCurrency, requestPersistentStorage } from '@/lib/storage';
import { getIcon } from '@/lib/icons';
import { descriptionSuggestions } from '@/lib/suggestions';
import { db } from '@/db/database';
import { todayISO } from '@/lib/date';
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

const CURRENCY_OPTIONS = CURRENCIES.map((c) => ({ value: c.code, label: c.code }));

const REPEAT_OPTIONS: { value: RepeatChoice; label: string }[] = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'weekly', label: FREQUENCY_LABEL.weekly },
  { value: 'monthly', label: FREQUENCY_LABEL.monthly },
  { value: 'yearly', label: FREQUENCY_LABEL.yearly },
];

function initialCurrency(fallback: string): string {
  const last = getLastCurrency();
  return last && CURRENCIES.some((c) => c.code === last) ? last : fallback;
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
    control,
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
  const options = byType[type];
  const decimals = currencyDecimals(selectedCurrency);

  const categoryOptions = options.map((c) => {
    const Icon = getIcon(c.icon);
    const color = c.color ?? '#94a3b8';
    return {
      value: c.name,
      label: c.name,
      leading: (
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: `${color}1f`, color }}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      ),
    };
  });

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
    if (!exists) setValue('category', options[0].name);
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
            options={CURRENCY_OPTIONS}
          />
        </div>
        <Input
          id="amount"
          type="number"
          step={decimals === 0 ? '1' : '0.01'}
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

      <Controller
        control={control}
        name="category"
        rules={{ required: 'Pick a category' }}
        render={({ field }) => (
          <Dropdown
            label="Category"
            value={field.value}
            onChange={field.onChange}
            options={categoryOptions}
            error={errors.category?.message}
            placeholder="Select a category"
          />
        )}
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
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                    active
                      ? 'border-brand-800 bg-brand-800 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-brand-950'
                      : 'border-border bg-surface text-content-muted hover:border-brand-400 hover:text-content'
                  )}
                >
                  {text}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className={isEdit ? undefined : 'grid grid-cols-2 gap-3'}>
        <Input
          label={repeat === 'none' ? 'Date' : 'Starts on'}
          type="date"
          max={todayISO()}
          error={errors.date?.message}
          {...register('date', { required: 'Pick a date' })}
        />
        {!isEdit && (
          <Dropdown
            label="Repeat"
            value={repeat}
            onChange={(v) => setValue('repeat', v as RepeatChoice)}
            options={REPEAT_OPTIONS}
          />
        )}
      </div>

      {/* Hidden submit allows Enter-to-submit; the visible button lives in the modal footer. */}
      <button type="submit" className="hidden" disabled={isSubmitting} aria-hidden />
    </form>
  );
}
