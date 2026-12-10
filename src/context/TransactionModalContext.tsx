import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  TransactionForm,
  TRANSACTION_FORM_ID,
  type RepeatChoice,
} from '@/components/transactions/TransactionForm';
import { useSettings } from '@/hooks/useSettings';
import { useToast } from './ToastContext';
import { deleteTransaction } from '@/db/repository';
import type { Transaction, TransactionType } from '@/types';

interface TransactionModalContextValue {
  openAdd: (type?: TransactionType, repeat?: RepeatChoice) => void;
  openEdit: (transaction: Transaction) => void;
  close: () => void;
}

const TransactionModalContext =
  createContext<TransactionModalContextValue | null>(null);

export function TransactionModalProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const { toast } = useToast();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [defaultType, setDefaultType] = useState<TransactionType>('expense');
  const [defaultRepeat, setDefaultRepeat] = useState<RepeatChoice>('none');

  const openAdd = useCallback(
    (type: TransactionType = 'expense', repeat: RepeatChoice = 'none') => {
      setEditing(null);
      setDefaultType(type);
      setDefaultRepeat(repeat);
      setOpen(true);
    },
    []
  );

  const openEdit = useCallback((transaction: Transaction) => {
    setEditing(transaction);
    setConfirmingDelete(false);
    setOpen(true);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  // Two taps to delete: the first arms the button, the second deletes.
  const handleDelete = async () => {
    if (editing?.id == null) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    await deleteTransaction(editing.id);
    toast('Transaction deleted', 'success');
    close();
  };

  const value = useMemo(
    () => ({ openAdd, openEdit, close }),
    [openAdd, openEdit, close]
  );

  return (
    <TransactionModalContext.Provider value={value}>
      {children}
      <Modal
        open={open}
        onClose={close}
        title={editing ? 'Edit transaction' : 'New transaction'}
        footer={
          <div className="flex gap-3">
            {editing ? (
              <Button
                variant={confirmingDelete ? 'danger' : 'secondary'}
                fullWidth
                onClick={handleDelete}
                type="button"
              >
                {confirmingDelete ? 'Tap again to delete' : 'Delete'}
              </Button>
            ) : (
              <Button variant="secondary" fullWidth onClick={close} type="button">
                Cancel
              </Button>
            )}
            <Button type="submit" form={TRANSACTION_FORM_ID} fullWidth>
              {editing ? 'Save changes' : 'Add transaction'}
            </Button>
          </div>
        }
      >
        {/* Remount per open so RHF re-initializes with the right defaults. */}
        {open && (
          <TransactionForm
            key={editing?.id ?? 'new'}
            transaction={editing}
            defaultType={defaultType}
            defaultRepeat={defaultRepeat}
            currency={settings.currency}
            onSuccess={close}
          />
        )}
      </Modal>
    </TransactionModalContext.Provider>
  );
}

export function useTransactionModal(): TransactionModalContextValue {
  const ctx = useContext(TransactionModalContext);
  if (!ctx)
    throw new Error(
      'useTransactionModal must be used within a TransactionModalProvider'
    );
  return ctx;
}
