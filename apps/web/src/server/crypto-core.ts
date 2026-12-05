import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/** AES-256-GCM sealed value. `aad` (e.g. the user id) binds the ciphertext to its owner. */
export interface Sealed {
  readonly ciphertext: Uint8Array;
  readonly iv: Uint8Array;
  readonly authTag: Uint8Array;
  readonly keyVersion: number;
}

export type Keyring = ReadonlyMap<number, Buffer>;

const ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function seal(plaintext: string, aad: string, keyring: Keyring, keyVersion: number): Sealed {
  const key = keyring.get(keyVersion);
  if (!key || key.length !== 32) throw new Error(`missing or invalid key version ${keyVersion}`);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return { ciphertext, iv, authTag: cipher.getAuthTag(), keyVersion };
}

export function open(sealed: Sealed, aad: string, keyring: Keyring): string {
  const key = keyring.get(sealed.keyVersion);
  if (!key) throw new Error(`unknown key version ${sealed.keyVersion}`);
  if (sealed.iv.length !== IV_BYTES || sealed.authTag.length !== TAG_BYTES) {
    throw new Error('invalid iv or auth tag length');
  }
  const decipher = createDecipheriv(ALGO, key, Buffer.from(sealed.iv), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(Buffer.from(sealed.authTag));
  return Buffer.concat([
    decipher.update(Buffer.from(sealed.ciphertext)),
    decipher.final(),
  ]).toString('utf8');
}
