import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

type Tone = 'brand' | 'income' | 'expense' | 'neutral';

interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: Tone;
  subtitle?: string;
}

const toneMap: Record<Tone, string> = {
  brand: 'text-brand-600 dark:text-brand-300',
  income: 'text-income',
  expense: 'text-expense',
  neutral: 'text-content-muted',
};

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'brand',
  subtitle,
}: StatCardProps) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="flex items-center gap-1.5 text-sm font-medium text-content-muted">
        <Icon className={cn('h-4 w-4', toneMap[tone])} />
        {label}
      </p>
      <p className="figure mt-2 break-words text-xl text-content sm:text-2xl">{value}</p>
      {subtitle && <p className="mt-1 text-xs text-content-muted">{subtitle}</p>}
    </div>
  );
}
