import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-lg border border-line bg-surface-raised p-4 shadow-[0_1px_0_var(--color-line)] sm:p-6',
        className,
      )}
      {...props}
    />
  );
}
