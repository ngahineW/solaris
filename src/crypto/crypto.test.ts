import { describe, it, expect } from 'vitest';
import {
  deriveMasterKey,
  generateSalt,
  encryptItem,
  decryptItem,
  generateRecoveryPhrase,
  validateRecoveryPhrase,
  recoveryKeyFromPhrase,
  generateDeviceKeyPair,
  deriveSharedSecret,
  wrapKey,
  unwrapKey,
} from './index';

describe('crypto', () => {
  it('derives a deterministic 32-byte master key from password + salt', async () => {
    const salt = generateSalt();
    const k1 = await deriveMasterKey('correct horse battery staple', salt);
    const k2 = await deriveMasterKey('correct horse battery staple', salt);
    expect(k1.length).toBe(32);
    expect(k1).toEqual(k2);
  });

  it('produces different master keys for different passwords (same salt)', async () => {
    const salt = generateSalt();
    const k1 = await deriveMasterKey('one', salt);
    const k2 = await deriveMasterKey('two', salt);
    expect(k1).not.toEqual(k2);
  });

  it('round-trips a JSON value through encrypt → decrypt', async () => {
    const salt = generateSalt();
    const masterKey = await deriveMasterKey('test password', salt);
    const value = { hello: 'world', n: 42, nested: { ok: true } };
    const encrypted = encryptItem(value, masterKey);
    const decrypted = decryptItem<typeof value>(encrypted, masterKey);
    expect(decrypted).toEqual(value);
  });

  it('fails decryption with the wrong master key', async () => {
    const salt = generateSalt();
    const k1 = await deriveMasterKey('one', salt);
    const k2 = await deriveMasterKey('two', salt);
    const encrypted = encryptItem({ secret: true }, k1);
    expect(() => decryptItem(encrypted, k2)).toThrow();
  });

  it('generates a valid 24-word recovery phrase that round-trips validation', () => {
    const phrase = generateRecoveryPhrase();
    expect(phrase.words.length).toBe(24);
    expect(validateRecoveryPhrase(phrase.text)).toBe(true);
  });

  it('rejects a recovery phrase with a flipped word', () => {
    const phrase = generateRecoveryPhrase();
    const corrupted = phrase.words.slice();
    corrupted[0] = corrupted[0] === 'abandon' ? 'ability' : 'abandon';
    expect(validateRecoveryPhrase(corrupted.join(' '))).toBe(false);
  });

  it('derives a deterministic recovery key from a phrase', () => {
    const phrase = generateRecoveryPhrase();
    const k1 = recoveryKeyFromPhrase(phrase.text);
    const k2 = recoveryKeyFromPhrase(phrase.text);
    expect(k1.length).toBe(32);
    expect(k1).toEqual(k2);
  });

  it('produces matching shared secrets between two device keypairs (X25519 ECDH)', () => {
    const a = generateDeviceKeyPair();
    const b = generateDeviceKeyPair();
    const ab = deriveSharedSecret(a.privateKey, b.publicKey);
    const ba = deriveSharedSecret(b.privateKey, a.publicKey);
    expect(ab).toEqual(ba);
    expect(ab.length).toBe(32);
  });

  it('wraps and unwraps an arbitrary key with a wrapper key', () => {
    const target = new Uint8Array(32).fill(7);
    const wrapper = new Uint8Array(32).fill(11);
    const { wrapped, nonce } = wrapKey(target, wrapper);
    const unwrapped = unwrapKey(wrapped, nonce, wrapper);
    expect(unwrapped).toEqual(target);
  });
});
