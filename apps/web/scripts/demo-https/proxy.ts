import type { IncomingHttpHeaders, OutgoingHttpHeaders } from 'node:http';
import { request } from 'node:http';
import { createServer, type Server } from 'node:https';
import { pipeline } from 'node:stream';

/** Headers that describe one connection and must not be passed on (RFC 9110 §7.6.1). */
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

export function withoutHopByHop(headers: IncomingHttpHeaders): OutgoingHttpHeaders {
  return Object.fromEntries(
    Object.entries(headers).filter(([name]) => !HOP_BY_HOP.has(name.toLowerCase())),
  );
}

/**
 * Headers for the request to the app. The Host is kept so Next.js server actions see the
 * same origin as the browser. This proxy is the first hop, so any X-Forwarded-* the phone
 * sent is replaced, never trusted.
 */
export function forwardHeaders(
  headers: IncomingHttpHeaders,
  remoteAddress: string | undefined,
): OutgoingHttpHeaders {
  const kept = Object.fromEntries(
    Object.entries(withoutHopByHop(headers)).filter(
      ([name]) => !name.toLowerCase().startsWith('x-forwarded-'),
    ),
  );
  return {
    ...kept,
    'x-forwarded-for': (remoteAddress ?? 'unknown').replace(/^::ffff:/, ''),
    'x-forwarded-proto': 'https',
    ...(headers.host ? { 'x-forwarded-host': headers.host } : {}),
  };
}

export interface DemoProxyOptions {
  readonly key: string;
  readonly cert: string;
  /** The app's plain-HTTP port on this computer. */
  readonly targetPort: number;
  readonly targetHost?: string;
}

const NOT_READY = 'SukatShare is still starting. Wait a few seconds and reload.';

/** An HTTPS front door that passes every request to the app running on localhost. */
export function createDemoProxy({
  key,
  cert,
  targetPort,
  targetHost = '127.0.0.1',
}: DemoProxyOptions): Server {
  return createServer({ key, cert }, (req, res) => {
    const upstream = request(
      {
        host: targetHost,
        port: targetPort,
        method: req.method,
        path: req.url,
        headers: forwardHeaders(req.headers, req.socket.remoteAddress),
      },
      (answer) => {
        if (res.destroyed) return void answer.resume(); // the phone already left: drop it
        res.writeHead(answer.statusCode ?? 502, withoutHopByHop(answer.headers));
        pipeline(answer, res, () => undefined);
      },
    );
    // A phone that navigates away closes its connection: stop waiting on the app for it.
    res.once('close', () => {
      if (!res.writableFinished) upstream.destroy();
    });
    upstream.on('error', () => {
      if (res.destroyed) return;
      if (res.headersSent) return void res.destroy();
      res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '3' });
      res.end(NOT_READY);
    });
    pipeline(req, upstream, () => undefined);
  });
}
