/** Only same-site relative paths are allowed as post-login redirects (no open redirects). */
export function safeNextPath(value: unknown, fallback = '/me'): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  for (const ch of value) if (ch.charCodeAt(0) < 0x20) return fallback;
  return value;
}
