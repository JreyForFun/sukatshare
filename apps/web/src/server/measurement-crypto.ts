import 'server-only';
import { measurementPayloadSchema, type MeasurementPayload } from '@sukatshare/shared';
import { measurementEnv } from './env';
import { open, seal, type Keyring, type Sealed } from './crypto-core';

export const CURRENT_KEY_VERSION = 1;

function keyring(): Keyring {
  return new Map([[1, Buffer.from(measurementEnv().MEASUREMENT_KEY_V1, 'base64')]]);
}

/** Encrypts a validated payload, bound to its owner. */
export function encryptMeasurements(userId: string, payload: MeasurementPayload): Sealed {
  return seal(JSON.stringify(payload), userId, keyring(), CURRENT_KEY_VERSION);
}

/** Decrypts and re-validates. Only call for the owner of the data. */
export function decryptMeasurements(userId: string, sealed: Sealed): MeasurementPayload {
  return measurementPayloadSchema.parse(JSON.parse(open(sealed, userId, keyring())));
}
