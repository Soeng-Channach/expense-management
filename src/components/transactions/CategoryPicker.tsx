import { getIcon } from '@/lib/icons';
import { cn } from '@/lib/cn';
import type { Category } from '@/types';

interface CategoryPickerProps {
  categories: Category[];
  value: string;
  onChange: (name: string) => void;
}

/** All categories visible at once: picking one is a single tap. */
export function CategoryPicker({ categories, value, onChange }: CategoryPickerProps) {
  return (
    <div>
      <span id="category-label" className="label-base">
        Category
      </span>
      <div
        role="radiogroup"
        aria-labelledby="category-label"
        className="grid grid-cols-4 gap-2"
      >
        {categories.map((c) => {
          const Icon = getIcon(c.icon);
          const color = c.color ?? '#94a3b8';
          const active = c.name === value;
          return (
            <button
              key={c.id ?? c.name}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(c.name)}
              className={cn(
                'flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1 py-1.5 transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                active
                  ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
                  : 'border-transparent hover:bg-surface-muted'
              )}
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full"
                style={{ backgroundColor: `${color}1f`, color }}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span
                className={cn(
                  'w-full truncate text-center text-[11px]',
                  active ? 'font-semibold text-content' : 'text-content-muted'
                )}
              >
                {c.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
