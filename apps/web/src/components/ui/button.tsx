import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  // The transparent border becomes visible in forced-colors mode, keeping the button's edge.
  'inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-lg border-2 border-transparent px-4 text-base font-semibold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 hover:no-underline',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-on-brand hover:bg-brand-strong hover:text-on-brand',
        secondary:
          'border-2 border-brand bg-surface text-brand hover:bg-brand-soft hover:text-brand-strong',
        ghost: 'text-ink hover:bg-surface-muted hover:text-ink',
        danger: 'bg-danger text-white hover:bg-red-800 hover:text-white',
      },
      size: {
        md: 'py-2',
        lg: 'py-3 text-lg',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
