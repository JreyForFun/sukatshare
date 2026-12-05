import type { ReactNode } from 'react';
import { FieldError } from './field';

interface Option {
  value: string;
  label: ReactNode;
  description?: ReactNode;
}

interface RadioGroupProps {
  name: string;
  legend: string;
  options: readonly Option[];
  defaultValue?: string;
  error?: string;
  onChange?: (value: string) => void;
}

/** Fieldset of large, tappable radio cards. */
export function RadioGroup({
  name,
  legend,
  options,
  defaultValue,
  error,
  onChange,
}: RadioGroupProps) {
  const errorId = error ? `f-${name}-error` : undefined;
  return (
    <fieldset aria-describedby={errorId} className="space-y-2">
      <legend className="mb-1 font-semibold">{legend}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className="flex min-h-touch cursor-pointer items-start gap-3 rounded-lg border-2 border-line p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            defaultChecked={defaultValue === o.value}
            onChange={onChange ? () => onChange(o.value) : undefined}
            className="mt-1 size-5 accent-brand"
          />
          <span>
            <span className="block font-semibold">{o.label}</span>
            {o.description ? (
              <span className="block text-sm text-muted">{o.description}</span>
            ) : null}
          </span>
        </label>
      ))}
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}

interface CheckboxProps {
  name: string;
  label: ReactNode;
  error?: string;
  required?: boolean;
  defaultChecked?: boolean;
}

export function Checkbox({ name, label, error, required, defaultChecked }: CheckboxProps) {
  const errorId = error ? `f-${name}-error` : undefined;
  return (
    <div className="space-y-1">
      <label className="flex min-h-touch cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name={name}
          required={required}
          defaultChecked={defaultChecked}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className="mt-1 size-5 shrink-0 accent-brand"
        />
        <span>{label}</span>
      </label>
      <FieldError id={errorId} message={error} />
    </div>
  );
}
