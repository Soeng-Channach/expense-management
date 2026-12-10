import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems';
import { Logo } from './Logo';
import { cn } from '@/lib/cn';

export function Sidebar() {
  return (
    <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border/70 lg:bg-surface">
      <div className="flex h-16 items-center gap-3 px-6">
        <Logo />
        <div className="leading-tight">
          <p className="font-display text-base font-bold text-content">TrackExpense</p>
          <p className="text-xs text-content-muted">Your money, on your device</p>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 px-3 py-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                isActive
                  ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                  : 'text-content-muted hover:bg-surface-muted hover:text-content'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-accent-500" />
                )}
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 2} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <p className="flex items-center gap-2 px-6 py-5 text-xs text-content-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-income" />
        Works offline. Nothing leaves this device.
      </p>
    </aside>
  );
}
