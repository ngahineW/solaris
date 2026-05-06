import {
  generateDeviceKeyPair,
  deriveSharedSecret,
  wrapKey,
  unwrapKey,
  type DeviceKeyPair,
  type MasterKey,
} from '../crypto';

/**
 * Multi-device pairing — bind a new device to an existing account.
 *
 * Pattern: existing device shows a pairing payload (QR or 6-digit
 * code referencing a server-stored ephemeral pairing record). New
 * device generates a keypair, posts its public key + the code; the
 * existing device fetches the new device's public key, derives a
 * shared secret via X25519 ECDH, wraps the master key with the
 * shared secret, and posts the wrapped key. The new device unwraps
 * with its own private key and the shared secret.
 *
 * The server only ever sees public keys and ciphertext.
 */

export interface PairingPayload {
  /** Short code shown on screen (server-tied; expires fast). */
  code: string;
  /** Hocuspocus / sync server origin so the new device knows where to talk. */
  serverUrl: string;
  /** Expiration timestamp. */
  expiresAt: number;
}

export interface NewDeviceHandshake {
  /** This device's keypair (private stays here; public goes to server). */
  keyPair: DeviceKeyPair;
  /** Pairing code retrieved by scanning/typing on the existing device's screen. */
  code: string;
}

export interface PairingResponse {
  /** Existing device's public key — needed for ECDH. */
  existingDevicePublicKey: Uint8Array;
  /** Master key wrapped by the shared secret. */
  wrappedMasterKey: Uint8Array;
  wrappedNonce: Uint8Array;
  /** Account UUID + salt so the new device can build its local DB. */
  accountId: string;
  salt: Uint8Array;
}

/** Existing device: wrap the master key for a newly-discovered peer. */
export function wrapMasterKeyForNewDevice(
  ourKeyPair: DeviceKeyPair,
  newDevicePublicKey: Uint8Array,
  masterKey: MasterKey
): { wrappedMasterKey: Uint8Array; wrappedNonce: Uint8Array } {
  const sharedSecret = deriveSharedSecret(ourKeyPair.privateKey, newDevicePublicKey);
  const { wrapped, nonce } = wrapKey(masterKey, sharedSecret);
  return { wrappedMasterKey: wrapped, wrappedNonce: nonce };
}

/** New device: unwrap the master key using ECDH with the existing device. */
export function unwrapMasterKeyAfterPairing(
  ourKeyPair: DeviceKeyPair,
  response: PairingResponse
): MasterKey {
  const sharedSecret = deriveSharedSecret(ourKeyPair.privateKey, response.existingDevicePublicKey);
  return unwrapKey(response.wrappedMasterKey, response.wrappedNonce, sharedSecret);
}

export function generateNewDeviceKeys(): DeviceKeyPair {
  return generateDeviceKeyPair();
}

/** 6-digit pairing code — short, easily typed across devices. */
export function generatePairingCode(): string {
  const buf = new Uint8Array(3);
  crypto.getRandomValues(buf);
  const n = ((buf[0] << 16) | (buf[1] << 8) | buf[2]) % 1_000_000;
  return n.toString().padStart(6, '0');
}
