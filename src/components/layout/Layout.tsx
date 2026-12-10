import { useEffect } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { FloatingAddButton } from '@/components/FloatingAddButton';
import { InstallPrompt } from '@/components/InstallPrompt';
import { PWABadge } from '@/components/PWABadge';
import { useToast } from '@/context/ToastContext';
import { processRecurring } from '@/db/repository';

export function Layout() {
  const { toast } = useToast();

  // Record repeating transactions that came due since the app was last open.
  useEffect(() => {
    processRecurring()
      .then((count) => {
        if (count > 0) {
          toast(
            `Recorded ${count} repeating ${count === 1 ? 'transaction' : 'transactions'}`,
            'info'
          );
        }
      })
      .catch(() => {
        // Not fatal: the rules stay due and are retried on the next launch.
      });
  }, [toast]);

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar />

      <div className="lg:pl-64">
        <Header />
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12">
          <Outlet />
        </main>
      </div>

      <BottomNav />
      <FloatingAddButton />
      <InstallPrompt />
      <PWABadge />
      <ScrollRestoration />
    </div>
  );
}
