import { describe, expect, it } from 'vitest';
import { safeErr } from './safe-err';

describe('safeErr', () => {
  it('drops SQL params from driver messages', () => {
    const err = Object.assign(
      new Error('Failed query: insert into "user" values ($1)\nparams: ana@example.test,hash'),
      { code: '23505' },
    );
    const out = safeErr(err);
    expect(JSON.stringify(out)).not.toContain('ana@example.test');
    expect(out).toMatchObject({ name: 'Error', code: '23505' });
  });

  it('caps message length and summarizes the cause', () => {
    const err = new Error('x'.repeat(1000), { cause: new TypeError('inner secret') });
    const out = safeErr(err);
    expect(String(out.message)).toHaveLength(300);
    expect(out.cause).toEqual({ name: 'TypeError' });
  });

  it('handles non-errors', () => {
    expect(safeErr('boom')).toEqual({ type: 'string' });
  });
});
