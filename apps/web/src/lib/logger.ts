import 'server-only';
import pino from 'pino';

export const logger = pino({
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
