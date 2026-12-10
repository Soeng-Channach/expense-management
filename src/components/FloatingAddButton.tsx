import { Plus } from 'lucide-react';
import { useTransactionModal } from '@/context/TransactionModalContext';

/**
 * Floating action button to add a transaction. Sits above the mobile bottom
 * navigation, and bottom-right on desktop. It is the only marigold surface in
 * the app, so it is always the easiest thing to find.
 */
export function FloatingAddButton() {
  const { openAdd } = useTransactionModal();

  return (
    <button
      onClick={() => openAdd()}
      aria-label="Add transaction"
      className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl
        bg-accent-400 text-brand-950 shadow-fab transition hover:bg-accent-300 active:scale-95
        focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/40
        lg:bottom-8 lg:right-8"
    >
      <Plus className="h-7 w-7" strokeWidth={2.5} />
    </button>
  );
}
