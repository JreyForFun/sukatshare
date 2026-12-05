import { getAuth } from '@/server/auth';

export const dynamic = 'force-dynamic';

/**
 * Only the endpoints the browser needs are exposed over HTTP. Sign-up and sign-in go
 * through server actions (which apply per-email and per-IP limits); exposing Better Auth's
 * raw endpoints would let clients skip those limits.
 */
const ALLOWED = new Map<string, ReadonlySet<string>>([
  ['GET', new Set(['/api/auth/get-session'])],
  ['POST', new Set(['/api/auth/sign-out'])],
]);

async function handle(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (!ALLOWED.get(request.method)?.has(path)) {
    return Response.json({ error: 'not_found' }, { status: 404 });
  }
  return (await getAuth()).handler(request);
}

export const GET = handle;
export const POST = handle;
