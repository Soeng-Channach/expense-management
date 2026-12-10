import { useLocation } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { Logo } from './Logo';
import { NAV_ITEMS } from './navItems';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/cn';

function usePageTitle() {
  const { pathname } = useLocation();
  const match =
    NAV_ITEMS.find((i) => (i.to === '/' ? pathname === '/' : pathname.startsWith(i.to)));
  return match?.label ?? 'TrackExpense';
}

export function Header() {
  const title = usePageTitle();
  const { darkMode, toggle } = useTheme();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 bg-canvas/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-2.5">
        <Logo className="h-8 w-8 lg:hidden" />
        <h1 className="text-xl font-bold tracking-tight text-content sm:text-2xl">{title}</h1>
      </div>

      <button
        onClick={toggle}
        aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-full',
          'text-content-muted transition hover:bg-surface hover:text-content',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40'
        )}
      >
        {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>
    </header>
  );
}
