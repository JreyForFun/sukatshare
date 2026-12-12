import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generate } from 'selfsigned';
import { z } from 'zod';

/** A demo certificate lasts a month; it is remade when it is about to expire or the IPs change. */
export const CERT_DAYS = 30;
const DAY_MS = 86_400_000;

const StoredCert = z.object({
  key: z.string().startsWith('-----BEGIN'),
  cert: z.string().startsWith('-----BEGIN'),
  hosts: z.array(z.string()),
  notAfter: z.number(),
});
export type StoredCert = z.infer<typeof StoredCert>;

async function createCert(hosts: readonly string[], now: Date): Promise<StoredCert> {
  const notAfter = new Date(now.getTime() + CERT_DAYS * DAY_MS);
  const pems = await generate([{ name: 'commonName', value: 'SukatShare local demo' }], {
    keyType: 'ec',
    curve: 'P-256',
    algorithm: 'sha256',
    notBeforeDate: now,
    notAfterDate: notAfter,
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, critical: true },
      { name: 'extKeyUsage', serverAuth: true },
      {
        name: 'subjectAltName',
        altNames: hosts.map((host) =>
          /^[\d.]+$/.test(host) ? { type: 7, ip: host } : { type: 2, value: host },
        ),
      },
    ],
  });
  return { key: pems.private, cert: pems.cert, hosts: [...hosts], notAfter: notAfter.getTime() };
}

function readStored(file: string): StoredCert | null {
  try {
    return StoredCert.parse(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    return null; // missing or damaged: make a new one
  }
}

/**
 * The demo's TLS key and certificate, kept in `dir` (under the gitignored .data/). A new one
 * is made the first time, when it is about to expire, or when this computer's addresses change.
 */
export async function loadOrCreateCert(
  dir: string,
  hosts: readonly string[],
  now: Date = new Date(),
): Promise<{ readonly cert: StoredCert; readonly created: boolean }> {
  const file = join(dir, 'cert.json');
  const stored = readStored(file);
  const fresh = stored !== null && stored.notAfter - now.getTime() > DAY_MS;
  const same = stored !== null && stored.hosts.join(',') === hosts.join(',');
  if (stored && fresh && same) return { cert: stored, created: false };
  const cert = await createCert(hosts, now);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(cert), { mode: 0o600 });
  return { cert, created: true };
}
