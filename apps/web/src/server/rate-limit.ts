import 'server-only';
import { rateLimitRepo, type RateLimitRule } from '@sukatshare/db';
import { getDb } from '@/lib/db';

export type { RateLimitRule };

/** Returns true when the request is allowed. Every listed key must have budget left. */
export async function takeRateLimit(
  checks: readonly { key: string; rule: RateLimitRule }[],
): Promise<boolean> {
  const db = await getDb();
  const results = await Promise.all(checks.map((c) => rateLimitRepo.consume(db, c.key, c.rule)));
  return results.every((r) => r.allowed);
}

/** True when the key has no budget left (does not consume). */
export async function rateLimitExhausted(key: string, rule: RateLimitRule): Promise<boolean> {
  return rateLimitRepo.isExhausted(await getDb(), key, rule);
}
