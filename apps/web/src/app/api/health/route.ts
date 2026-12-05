import { NextResponse } from 'next/server';
import { pingDb } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const ok = await pingDb(await getDb());
    return NextResponse.json(
      { status: ok ? 'ok' : 'degraded', db: ok },
      { status: ok ? 200 : 503 },
    );
  } catch (err) {
    logger.error({ err }, 'health check failed');
    return NextResponse.json({ status: 'error', db: false }, { status: 503 });
  }
}
