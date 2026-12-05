import { describe, expect, it } from 'vitest';
import { fieldErrorsFrom } from './form-state';

describe('fieldErrorsFrom', () => {
  it('keeps the first message per field', () => {
    expect(
      fieldErrorsFrom([
        { path: ['email'], message: 'invalidEmail' },
        { path: ['email'], message: 'required' },
        { path: [], message: 'generic' },
      ]),
    ).toEqual({ email: 'invalidEmail', form: 'generic' });
  });
});

describe('fieldErrorsFrom fallback', () => {
  it('maps non-key zod messages to "invalid"', () => {
    expect(
      fieldErrorsFrom([{ path: ['email'], message: 'Invalid input: expected string' }]),
    ).toEqual({ email: 'invalid' });
  });
});
