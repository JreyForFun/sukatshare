import { NextResponse } from 'next/server';
import { privacyRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { audit } from '@/server/audit';
import { decryptMeasurements } from '@/server/measurement-crypto';
import { authorizeRequest } from '@/server/session';

export const dynamic = 'force-dynamic';

/** Self-service JSON export. Measurements are decrypted for the owner only. */
export async function GET(): Promise<Response> {
  const auth = await authorizeRequest();
  if ('response' in auth) return auth.response;
  const { user } = auth;
  try {
    const data = await privacyRepo.exportUserData(await getDb(), user.id);
    // One unreadable set must not block the whole export (a data-subject right).
    const measurements = data.measurementSets.map((m) => {
      const base = { id: m.id, method: m.method, createdAt: m.createdAt };
      try {
        return { ...base, ...decryptMeasurements(user.id, m) };
      } catch (err) {
        logger.error({ err, setId: m.id }, 'export: measurement set could not be decrypted');
        return { ...base, error: 'undecryptable' };
      }
    });
    await audit(user.id, 'account.export', 'user', user.id);
    const body = JSON.stringify(
      { ...data, measurementSets: measurements, exportedAt: new Date() },
      null,
      2,
    );
    return new Response(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="sukatshare-my-data.json"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    logger.error({ err }, 'export failed');
    return NextResponse.json({ error: 'export_failed' }, { status: 500 });
  }
}
