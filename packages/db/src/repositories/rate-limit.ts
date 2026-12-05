import { sql } from 'drizzle-orm';
import { executeRows, type Db } from '../client';

export interface RateLimitRule {
  /** Window length in seconds. */
  readonly window: number;
  readonly max: number;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  /** Seconds until the window frees up; null when allowed. */
  readonly retryAfter: number | null;
}

/**
 * Atomically records one request against `key` in a fixed window (single upsert, so
 * concurrent requests cannot all pass a stale read). The stored count is capped at max + 1.
 */
export async function consume(db: Db, key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  if (!(rule.window > 0) || !Number.isInteger(rule.max) || rule.max < 1) {
    throw new RangeError('rate limit rule needs window > 0 and integer max >= 1');
  }
  const win = sql`make_interval(secs => ${rule.window}::double precision)`;
  const rows = await executeRows<{ count: number; retry_after: number }>(
    db,
    sql`
      insert into rate_limits (key, window_start, count) values (${key}, now(), 1)
      on conflict (key) do update set
        window_start = case when rate_limits.window_start <= now() - ${win}
          then now() else rate_limits.window_start end,
        count = case when rate_limits.window_start <= now() - ${win}
          then 1 else least(rate_limits.count + 1, ${rule.max + 1}::int) end
      returning count, extract(epoch from (window_start + ${win} - now()))::float8 as retry_after
    `,
  );
  const row = rows[0];
  if (!row) throw new Error('rate limit upsert returned no row');
  const allowed = Number(row.count) <= rule.max;
  return {
    allowed,
    retryAfter: allowed ? null : Math.max(1, Math.ceil(Number(row.retry_after))),
  };
}

/** Read-only check: true when `key` already used its whole budget in the current window. */
export async function isExhausted(db: Db, key: string, rule: RateLimitRule): Promise<boolean> {
  const win = sql`make_interval(secs => ${rule.window}::double precision)`;
  const rows = await executeRows<{ count: number }>(
    db,
    sql`select count from rate_limits where key = ${key} and window_start > now() - ${win}`,
  );
  return Number(rows[0]?.count ?? 0) >= rule.max;
}
