/**
 * Shortens a full name to "First L." for lists that anyone at the hub desk can see.
 * Seekers may be minors, so full names appear only after a pickup code is verified.
 */
export function maskName(name: string | null | undefined): string | null {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const [first, second] = parts;
  if (!first) return null;
  return second ? `${first} ${second.charAt(0).toLocaleUpperCase()}.` : first;
}
