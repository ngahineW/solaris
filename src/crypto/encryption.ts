import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { randomBytes } from '@noble/hashes/utils.js';
import type { MasterKey } from './keys';

/**
 * Per-item authenticated encryption.
 *
 * Each entry / bullet / preference / goal gets its own random
 * Data Encryption Key (DEK). The DEK encrypts the content with
 * XChaCha20-Poly1305. The DEK itself is wrapped with the master key.
 *
 * Wire format is `EncryptedItem` — opaque to the server, decryptable
 * only by clients holding the master key.
 */

const DEK_LEN = 32;
const NONCE_LEN = 24; // XChaCha20 uses 24-byte nonces

export interface EncryptedItem {
  /** Ciphertext + auth tag, base64. */
  ct: string;
  /** Nonce for the content cipher, base64. */
  n: string;
  /** Wrapped DEK (encrypted with master key) + its nonce, base64. */
  k: string;
  /** Key wrap nonce, base64. */
  kn: string;
  /** Format version — bump if we change the scheme. */
  v: 1;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64encode(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}
function b64decode(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Encrypt a JSON-serializable value into an `EncryptedItem`. */
export function encryptItem<T>(plaintext: T, masterKey: MasterKey): EncryptedItem {
  if (masterKey.length !== 32) throw new Error('master key must be 32 bytes');

  // Generate a fresh DEK per item.
  const dek = randomBytes(DEK_LEN);

  // Encrypt the content with the DEK.
  const nonce = randomBytes(NONCE_LEN);
  const contentBytes = enc.encode(JSON.stringify(plaintext));
  const ct = xchacha20poly1305(dek, nonce).encrypt(contentBytes);

  // Wrap the DEK with the master key.
  const keyNonce = randomBytes(NONCE_LEN);
  const wrappedKey = xchacha20poly1305(masterKey, keyNonce).encrypt(dek);

  return {
    ct: b64encode(ct),
    n: b64encode(nonce),
    k: b64encode(wrappedKey),
    kn: b64encode(keyNonce),
    v: 1,
  };
}

/** Decrypt an `EncryptedItem` back to its plaintext value. */
export function decryptItem<T>(item: EncryptedItem, masterKey: MasterKey): T {
  if (masterKey.length !== 32) throw new Error('master key must be 32 bytes');
  if (item.v !== 1) throw new Error(`unsupported encryption version: ${item.v}`);

  // Unwrap the DEK.
  const wrappedKey = b64decode(item.k);
  const keyNonce = b64decode(item.kn);
  const dek = xchacha20poly1305(masterKey, keyNonce).decrypt(wrappedKey);

  // Decrypt the content.
  const ct = b64decode(item.ct);
  const nonce = b64decode(item.n);
  const plaintextBytes = xchacha20poly1305(dek, nonce).decrypt(ct);

  return JSON.parse(dec.decode(plaintextBytes)) as T;
}

/**
 * Wrap arbitrary bytes (used for wrapping a master key with a
 * device-pair shared secret, or with a passkey-derived secret).
 */
export function wrapKey(target: Uint8Array, wrapper: Uint8Array): { wrapped: Uint8Array; nonce: Uint8Array } {
  if (wrapper.length !== 32) throw new Error('wrapper key must be 32 bytes');
  const nonce = randomBytes(NONCE_LEN);
  const wrapped = xchacha20poly1305(wrapper, nonce).encrypt(target);
  return { wrapped, nonce };
}

export function unwrapKey(wrapped: Uint8Array, nonce: Uint8Array, wrapper: Uint8Array): Uint8Array {
  if (wrapper.length !== 32) throw new Error('wrapper key must be 32 bytes');
  return xchacha20poly1305(wrapper, nonce).decrypt(wrapped);
}
