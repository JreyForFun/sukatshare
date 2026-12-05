import type { ReactNode, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { FieldError, inputClass } from './field';

interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  name: string;
  label: string;
  hint?: ReactNode;
  error?: string;
}

export function TextareaField({
  name,
  label,
  hint,
  error,
  className,
  id,
  ...props
}: TextareaFieldProps) {
  const inputId = id ?? `f-${name}`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <textarea
        id={inputId}
        name={name}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        className={cn(inputClass, 'min-h-24', className)}
        {...props}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}
