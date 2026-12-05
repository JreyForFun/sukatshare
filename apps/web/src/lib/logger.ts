import 'server-only';
import pino from 'pino';
import { safeErr } from './safe-err';

export const logger = pino({
  serializers: { err: safeErr },
  level: process.env.LOG_LEVEL ?? 'info',
  base: { app: 'sukatshare-web' },
  redact: {
    paths: [
      'password',
      '*.password',
      'token',
      '*.token',
      'authorization',
      '*.authorization',
      'cookie',
      '*.cookie',
      'req.headers.cookie',
      'req.headers.authorization',
      'measurements',
      '*.measurements',
      'values',
      '*.values',
      'ciphertext',
      '*.ciphertext',
      'pickupCode',
      '*.pickupCode',
      'guardianContact',
      '*.guardianContact',
    ],
    censor: '[redacted]',
  },
});
