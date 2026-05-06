import { argon2id } from '@noble/hashes/argon2.js';
import { randomBytes } from '@noble/hashes/utils.js';
import { x25519 } from '@noble/curves/ed25519.js';

/**
 * Tirea key derivation.
 *
 * Master key is derived from the user's password + a per-user salt via
 * Argon2id. The master key never leaves the device — it's not stored;
 * we re-derive it on unlock. Cost is tuned to ~100ms on a modern phone.
 */

const ARGON2_COST = {
  t: 3,           // time cost (iterations)
  m: 64 * 1024,   // memory cost (KiB) — 64 MiB
  p: 1,           // parallelism
  dkLen: 32,      // 256-bit master key
};

export type MasterKey = Uint8Array;

export interface DeviceKeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
}

/** Derive a 32-byte master key from a password + per-user salt. */
export async function deriveMasterKey(
  password: string,
  salt: Uint8Array
): Promise<MasterKey> {
  if (salt.length !== 16) throw new Error('salt must be 16 bytes');
  const pwBytes = new TextEncoder().encode(password.normalize('NFKC'));
  return argon2id(pwBytes, salt, ARGON2_COST);
}

/** Generate a fresh 16-byte salt for new users. */
export function generateSalt(): Uint8Array {
  return randomBytes(16);
}

/** Generate a fresh device keypair for multi-device pairing. */
export function generateDeviceKeyPair(): DeviceKeyPair {
  // v2 of @noble/curves renamed randomPrivateKey → randomSecretKey.
  const privateKey = x25519.utils.randomSecretKey();
  const publicKey = x25519.getPublicKey(privateKey);
  return { publicKey, privateKey };
}

/**
 * Compute a shared secret between two device keypairs (X25519 ECDH).
 * Used during multi-device pairing to derive a transport key for
 * wrapping the master key.
 */
export function deriveSharedSecret(
  ourPrivate: Uint8Array,
  theirPublic: Uint8Array
): Uint8Array {
  return x25519.getSharedSecret(ourPrivate, theirPublic);
}
