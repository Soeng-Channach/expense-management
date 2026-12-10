import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems';
import { cn } from '@/lib/cn';

export function BottomNav() {
  const items = NAV_ITEMS.filter((i) => i.primary);

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-surface/95 backdrop-blur-md lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5 px-1 pt-1.5">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                isActive ? 'text-brand-800 dark:text-brand-200' : 'text-content-muted'
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                    isActive && 'bg-brand-100 dark:bg-brand-500/20'
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 2} />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
