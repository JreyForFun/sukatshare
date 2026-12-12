import { networkInterfaces } from 'node:os';

type Interfaces = ReturnType<typeof networkInterfaces>;

/** Adapters that phones can't reach: VMs, WSL/Hyper-V, Docker, VPN tunnels. */
const VIRTUAL_ADAPTER =
  /vmware|virtualbox|vethernet|hyper-v|wsl|docker|vbox|tailscale|zerotier|utun|tun\d|tap/i;

/** Home and hotspot Wi-Fi usually hand out 192.168.x.x, then 10.x, then 172.16-31.x. */
function rangeRank(ip: string): number {
  if (ip.startsWith('192.168.')) return 0;
  if (ip.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
  return 3;
}

/**
 * This computer's IPv4 addresses on the local network, most Wi-Fi-like first: real
 * adapters before virtual ones, then by private range.
 */
export function lanAddresses(interfaces: Interfaces = networkInterfaces()): string[] {
  return Object.entries(interfaces)
    .flatMap(([name, list]) => (list ?? []).map((info) => ({ name, info })))
    .filter(({ info }) => info.family === 'IPv4' && !info.internal)
    .filter(({ info }) => !info.address.startsWith('169.254.')) // link-local: no DHCP
    .map(({ name, info }) => ({
      ip: info.address,
      rank: (VIRTUAL_ADAPTER.test(name) ? 10 : 0) + rangeRank(info.address),
    }))
    .sort((a, b) => a.rank - b.rank || a.ip.localeCompare(b.ip))
    .map(({ ip }) => ip);
}

/**
 * The address phones should open: the one asked for (it must belong to this computer),
 * otherwise the first of `lanAddresses`. Null when there is no usable address.
 */
export function pickHost(ips: readonly string[], wanted?: string): string | null {
  if (wanted !== undefined) return ips.includes(wanted) ? wanted : null;
  return ips[0] ?? null;
}

/** Every name the certificate must cover. */
export const certHosts = (ips: readonly string[]): string[] => ['localhost', '127.0.0.1', ...ips];

/** Variables the app refuses to start without (see src/server/env.ts). */
export const REQUIRED_ENV = [
  'DATABASE_URL',
  'BETTER_AUTH_SECRET',
  'MEASUREMENT_KEY_V1',
  'PICKUP_CODE_SECRET',
] as const;

export function missingEnv(env: Readonly<Record<string, string | undefined>>): string[] {
  return REQUIRED_ENV.filter((name) => !env[name]);
}
