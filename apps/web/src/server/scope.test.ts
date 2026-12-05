import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ getDb: vi.fn(async () => ({})) }));
vi.mock('@sukatshare/db', () => ({
  hubsRepo: { hubIdsForStaff: vi.fn(async () => ['hub-a']) },
}));

const { hubScopeFor, inScope } = await import('./scope');

const user = (role: 'seeker' | 'donor' | 'hub_staff' | 'admin') => ({
  id: 'u1',
  name: 'U',
  email: 'u@example.test',
  role,
  locale: 'en' as const,
});

describe('hub scope', () => {
  it('gives admins every hub and staff only their own', async () => {
    expect(await hubScopeFor(user('admin'))).toBe('all');
    expect(await hubScopeFor(user('hub_staff'))).toEqual({ hubIds: ['hub-a'] });
  });

  it('fails closed for seekers and donors', async () => {
    expect(await hubScopeFor(user('seeker'))).toEqual({ hubIds: [] });
    expect(await hubScopeFor(user('donor'))).toEqual({ hubIds: [] });
  });

  it('checks membership', () => {
    expect(inScope('all', 'x')).toBe(true);
    expect(inScope({ hubIds: ['a'] }, 'a')).toBe(true);
    expect(inScope({ hubIds: ['a'] }, 'b')).toBe(false);
    expect(inScope({ hubIds: [] }, 'a')).toBe(false);
  });
});
