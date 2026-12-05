import 'server-only';
import { pickupEnv } from './env';
import { deriveCode, hashCode, normalizeCode, sameHash } from './pickup-code-core';

export { normalizeCode, sameHash };

/** The pickup code for a reservation (derived, never stored). */
export const pickupCodeFor = (reservationId: string): string =>
  deriveCode(pickupEnv().PICKUP_CODE_SECRET, reservationId);

/** Keyed hash of a normalized pickup code. */
export const pickupCodeHash = (code: string): string =>
  hashCode(pickupEnv().PICKUP_CODE_SECRET, code);
