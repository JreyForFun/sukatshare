/**
 * Result of a form server action. Messages are i18n keys under `forms.errors`
 * (status 'error') or `forms.success` (status 'success').
 */
export interface FormState {
  readonly status: 'idle' | 'error' | 'success';
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
  /** Echo of non-secret values so the form keeps them after an error. */
  readonly values?: Readonly<Record<string, string>>;
}

export const IDLE: FormState = { status: 'idle' };

/** Custom zod messages are i18n keys (camelCase words); anything else becomes 'invalid'. */
const I18N_KEY = /^[a-zA-Z]+$/;

/** Maps zod issues to { field: i18nKey } using the issue message as the key. */
export function fieldErrorsFrom(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? 'form');
    out[key] ??= I18N_KEY.test(i.message) ? i.message : 'invalid';
  }
  return out;
}
