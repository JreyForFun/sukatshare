import { mkdtempSync, rmSync } from 'node:fs';
import { createServer as createHttpServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CERT_DAYS, loadOrCreateCert } from './cert';
import { certHosts, lanAddresses, missingEnv, pickHost } from './network';
import { createDemoProxy, forwardHeaders } from './proxy';

const iface = (address: string, internal = false) => ({
  address,
  netmask: '255.255.255.0',
  family: 'IPv4' as const,
  mac: '00:00:00:00:00:00',
  internal,
  cidr: null,
});

describe('network', () => {
  it('lists external IPv4 addresses, skipping loopback, IPv6 and link-local', () => {
    const ips = lanAddresses({
      lo: [iface('127.0.0.1', true)],
      wifi: [iface('192.168.1.20'), { ...iface('fe80::1'), family: 'IPv6' as const, scopeid: 0 }],
      vEthernet: [iface('172.20.80.1')],
      apipa: [iface('169.254.10.2')],
    });
    expect(ips).toEqual(['192.168.1.20', '172.20.80.1']);
  });

  it('puts the real Wi-Fi before VMware and WSL adapters, even in the same range', () => {
    // The layout of a typical Windows laptop with VMware and WSL installed.
    const ips = lanAddresses({
      'VMware Network Adapter VMnet1': [iface('192.168.246.1')],
      'Wi-Fi': [iface('192.168.254.180')],
      'VMware Network Adapter VMnet8': [iface('192.168.89.1')],
      'vEthernet (WSL (Hyper-V firewall))': [iface('172.26.176.1')],
      Ethernet: [iface('10.0.0.8')],
    });
    expect(ips).toEqual([
      '192.168.254.180',
      '10.0.0.8',
      '192.168.246.1',
      '192.168.89.1',
      '172.26.176.1',
    ]);
    expect(pickHost(ips)).toBe('192.168.254.180');
  });

  it('honours a valid --host and refuses one this computer does not have', () => {
    expect(pickHost(['172.20.80.1', '10.0.0.5'], '172.20.80.1')).toBe('172.20.80.1');
    expect(pickHost(['10.0.0.5'], '192.168.9.9')).toBeNull();
    expect(pickHost([])).toBeNull();
    expect(certHosts(['10.0.0.5'])).toEqual(['localhost', '127.0.0.1', '10.0.0.5']);
  });

  it('names the required variables that are missing', () => {
    expect(missingEnv({ DATABASE_URL: 'x', BETTER_AUTH_SECRET: '' })).toEqual([
      'BETTER_AUTH_SECRET',
      'MEASUREMENT_KEY_V1',
      'PICKUP_CODE_SECRET',
    ]);
  });
});

describe('forwardHeaders', () => {
  it('keeps Host, drops hop-by-hop headers and replaces spoofed X-Forwarded-*', () => {
    const out = forwardHeaders(
      {
        host: '192.168.1.20:8443',
        connection: 'keep-alive',
        cookie: 'a=1',
        'x-forwarded-for': '6.6.6.6',
        'x-forwarded-host': 'evil.example',
      },
      '::ffff:192.168.1.33',
    );
    expect(out).toEqual({
      host: '192.168.1.20:8443',
      cookie: 'a=1',
      'x-forwarded-for': '192.168.1.33',
      'x-forwarded-proto': 'https',
      'x-forwarded-host': '192.168.1.20:8443',
    });
  });
});

describe('demo proxy', () => {
  let dir: string;
  let app: Server;
  let seen: { method?: string; url?: string; headers?: IncomingHttpHeaders; body?: string };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'demo-https-'));
    seen = {};
    app = createHttpServer((req, res) => {
      let body = '';
      req.on('data', (c: Buffer) => (body += c.toString()));
      req.on('end', () => {
        seen = { method: req.method, url: req.url, headers: req.headers, body };
        const answer = () => {
          res.writeHead(201, { 'content-type': 'text/plain', 'set-cookie': ['a=1', 'b=2'] });
          res.end('hello from the app');
        };
        if (req.url === '/slow') setTimeout(answer, 300);
        else answer();
      });
    });
    await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
  });

  afterAll(async () => {
    await new Promise<void>((done) => app.close(() => done()));
    rmSync(dir, { recursive: true, force: true });
  });

  function call(port: number, path: string, body?: string) {
    return new Promise<{ status: number; text: string; headers: IncomingHttpHeaders }>(
      (done, fail) => {
        const req = httpsRequest(
          {
            host: '127.0.0.1',
            port,
            path,
            method: body ? 'POST' : 'GET',
            rejectUnauthorized: false,
          },
          (res) => {
            let text = '';
            res.on('data', (c: Buffer) => (text += c.toString()));
            res.on('end', () => done({ status: res.statusCode ?? 0, text, headers: res.headers }));
          },
        );
        req.on('error', fail);
        req.end(body);
      },
    );
  }

  it('makes a reusable certificate and forwards requests to the app over HTTPS', async () => {
    const first = await loadOrCreateCert(dir, certHosts(['192.168.1.20']));
    expect(first.created).toBe(true);
    expect(first.cert.notAfter - Date.now()).toBeGreaterThan((CERT_DAYS - 1) * 86_400_000);
    const again = await loadOrCreateCert(dir, certHosts(['192.168.1.20']));
    expect(again.created).toBe(false);
    const moved = await loadOrCreateCert(dir, certHosts(['10.0.0.7']));
    expect(moved.created).toBe(true);

    const targetPort = (app.address() as AddressInfo).port;
    const proxy = createDemoProxy({ ...moved.cert, targetPort });
    await new Promise<void>((done) => proxy.listen(0, '127.0.0.1', done));
    const port = (proxy.address() as AddressInfo).port;
    try {
      const res = await call(port, '/me/measure?x=1', 'payload');
      expect(res).toMatchObject({ status: 201, text: 'hello from the app' });
      expect(res.headers['set-cookie']).toEqual(['a=1', 'b=2']);
      expect(seen).toMatchObject({ method: 'POST', url: '/me/measure?x=1', body: 'payload' });
      expect(seen.headers).toMatchObject({
        'x-forwarded-proto': 'https',
        'x-forwarded-for': '127.0.0.1',
      });
    } finally {
      await new Promise<void>((done) => proxy.close(() => done()));
    }
  });

  it('answers 502 with a retry hint while the app is not up', async () => {
    const { cert } = await loadOrCreateCert(dir, certHosts(['10.0.0.7']));
    const closed = createHttpServer();
    await new Promise<void>((done) => closed.listen(0, '127.0.0.1', done));
    const deadPort = (closed.address() as AddressInfo).port;
    await new Promise<void>((done) => closed.close(() => done()));

    const proxy = createDemoProxy({ ...cert, targetPort: deadPort });
    await new Promise<void>((done) => proxy.listen(0, '127.0.0.1', done));
    try {
      const res = await call((proxy.address() as AddressInfo).port, '/');
      expect(res.status).toBe(502);
      expect(res.text).toMatch(/still starting/);
    } finally {
      await new Promise<void>((done) => proxy.close(() => done()));
    }
  });

  it('keeps running when a phone leaves the page before the app answers', async () => {
    const { cert } = await loadOrCreateCert(dir, certHosts(['10.0.0.7']));
    const targetPort = (app.address() as AddressInfo).port;
    const proxy = createDemoProxy({ ...cert, targetPort });
    await new Promise<void>((done) => proxy.listen(0, '127.0.0.1', done));
    const port = (proxy.address() as AddressInfo).port;
    try {
      // Navigate away mid-request: the browser drops the connection before /slow answers.
      const left = httpsRequest({
        host: '127.0.0.1',
        port,
        path: '/slow',
        rejectUnauthorized: false,
      });
      left.on('error', () => undefined);
      left.end();
      await new Promise((r) => setTimeout(r, 100));
      left.destroy();
      await new Promise((r) => setTimeout(r, 400)); // the app answers into a closed response

      const next = await call(port, '/after');
      expect(next).toMatchObject({ status: 201, text: 'hello from the app' });
    } finally {
      await new Promise<void>((done) => proxy.close(() => done()));
    }
  });
});
