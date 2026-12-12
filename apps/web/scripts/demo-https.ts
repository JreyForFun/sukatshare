/**
 * Live demo on phones over Wi-Fi: `npm run demo:https` (after `npm run build`).
 *
 * Phone browsers only allow the camera on secure (HTTPS) pages, so this starts the built app
 * on localhost and puts an HTTPS front door in front of it on your Wi-Fi address, with a
 * self-signed certificate made on this computer (kept in .data/demo-https). Each phone shows a
 * certificate warning once. Body photos still never leave the phone; only this computer and
 * the phones on the same Wi-Fi are involved.
 *
 *   npm run demo:https [-- --port 8443] [--app-port 3000] [--host 192.168.1.20]
 *
 * It needs the same variables as `npm run start` (DATABASE_URL, BETTER_AUTH_SECRET, ...).
 * BETTER_AUTH_URL and TRUST_PROXY are set for you, so sign-in cookies match the Wi-Fi address.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadOrCreateCert } from './demo-https/cert';
import { certHosts, lanAddresses, missingEnv, pickHost } from './demo-https/network';
import { createDemoProxy } from './demo-https/proxy';

const DEFAULT_PORT = 8443;
const DEFAULT_APP_PORT = 3000;
const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const certDir = resolve(webDir, '../../.data/demo-https');

const out = (line: string): void => void process.stdout.write(`${line}\n`);

function option(args: readonly string[], name: string): string | undefined {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
}

function portOption(args: readonly string[], name: string, fallback: number): number {
  const raw = option(args, name);
  const port = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535)
    throw new Error(`${name} needs a number from 1 to 65535`);
  return port;
}

function preflight(): string | null {
  const missing = missingEnv(process.env);
  if (missing.length > 0)
    return `Set these first (same as for npm run start): ${missing.join(', ')}. See the README quick start.`;
  if (!existsSync(resolve(webDir, '.next/BUILD_ID')))
    return 'No production build found. Run: npm run build';
  return null;
}

function printWelcome(origin: string, ips: readonly string[], host: string): void {
  out('');
  out(`SukatShare demo: ${origin}`);
  out('  Open that address on phones connected to the same Wi-Fi (and on this computer).');
  out('  First visit: tap "Advanced", then "Proceed". The certificate is made on this computer.');
  const others = ips.filter((ip) => ip !== host);
  if (others.length > 0)
    out(`  Wrong network? Other addresses: ${others.join(', ')} (use --host <address>)`);
  out('  If phones cannot connect: allow Node.js on Private networks in Windows Firewall,');
  out('  or share a phone hotspot to this computer (venue Wi-Fi often blocks device-to-device).');
  out('Press Ctrl+C to stop.');
  out('');
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const port = portOption(args, '--port', DEFAULT_PORT);
  const appPort = portOption(args, '--app-port', DEFAULT_APP_PORT);
  const problem = preflight();
  if (problem) {
    out(problem);
    return 1;
  }
  const ips = lanAddresses();
  const host = pickHost(ips, option(args, '--host'));
  if (!host) {
    out(`No usable network address${option(args, '--host') ? ' matches --host' : ''}.`);
    out(`This computer has: ${ips.join(', ') || 'none'}. Connect to Wi-Fi or a phone hotspot.`);
    return 1;
  }
  const { cert, created } = await loadOrCreateCert(certDir, certHosts(ips));
  if (created) out('Made a new self-signed certificate for this computer (.data/demo-https).');
  const origin = `https://${host}:${port}`;

  // Open the HTTPS port first, so a busy port fails before the app starts.
  const proxy = createDemoProxy({ key: cert.key, cert: cert.cert, targetPort: appPort });
  const listening = await new Promise<Error | null>((ready) => {
    proxy.once('error', ready);
    proxy.listen(port, '0.0.0.0', () => ready(null));
  });
  if (listening) {
    out(`Could not open port ${port}: ${listening.message}. Try --port 9443.`);
    return 1;
  }
  printWelcome(origin, ips, host);

  const nextBin = createRequire(import.meta.url).resolve('next/dist/bin/next');
  const app = spawn(
    process.execPath,
    [nextBin, 'start', '--hostname', '127.0.0.1', '--port', String(appPort)],
    {
      cwd: webDir,
      env: { ...process.env, BETTER_AUTH_URL: origin, TRUST_PROXY: '1' },
      stdio: 'inherit',
    },
  );
  return new Promise<number>((done) => {
    const stop = (): void => void app.kill();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    app.once('exit', (code) => {
      proxy.close();
      done(code ?? 0);
    });
  });
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  },
);
