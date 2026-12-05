const MAX_MESSAGE = 300;

/**
 * Error serializer that never logs SQL parameters or driver detail fields (they can
 * contain emails, hashes or user data). Keeps name, code and a trimmed message.
 */
export function safeErr(err: unknown): Record<string, unknown> {
  if (!(err instanceof Error)) return { type: typeof err };
  const code = (err as { code?: unknown }).code;
  const paramsAt = err.message.indexOf('params:');
  const message = (paramsAt === -1 ? err.message : err.message.slice(0, paramsAt)).slice(
    0,
    MAX_MESSAGE,
  );
  const c = err.cause as { code?: unknown; constraint?: unknown } | undefined;
  const cause =
    err.cause instanceof Error
      ? {
          name: err.cause.name,
          ...(typeof c?.code === 'string' ? { code: c.code } : {}),
          ...(typeof c?.constraint === 'string' ? { constraint: c.constraint } : {}),
        }
      : undefined;
  return { name: err.name, message, ...(typeof code === 'string' ? { code } : {}), cause };
}
