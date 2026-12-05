import 'server-only';
import { isIP } from 'node:net';
import { headers } from 'next/headers';
import { authEnv } from './env';

/**
 * Client IP for rate limiting. X-Forwarded-For is only trusted behind a proxy
 * (TRUST_PROXY=1). Proxies append the address they saw, so the rightmost entry is the
 * one our proxy wrote; entries to its left are client-controlled and ignored.
 * Without a proxy, all clients share the "direct" bucket key.
 */
export async function clientIp(): Promise<string> {
  if (authEnv().TRUST_PROXY !== '1') return 'direct';
  const h = await headers();
  const last = h.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return last && isIP(last) ? last : 'unknown';
}
