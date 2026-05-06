import { sha256 } from '@noble/hashes/sha2.js';
import { generateMnemonic, validateMnemonic, mnemonicToEntropy } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

/**
 * 24-word recovery phrase — the ultimate backup for an E2E account.
 *
 * Uses BIP-39 (2048-word English wordlist, 11 bits/word). 24 words = 256
 * bits of entropy + an 8-bit checksum, matching hardware wallets. We
 * delegate the standard BIP-39 logic to @scure/bip39 (audited, by the
 * same author as @noble/*). The phrase is shown once at signup; we
 * never store it.
 *
 * The phrase deterministically produces a 32-byte recovery key that
 * unwraps a server-stored copy of the master key, so the user can
 * recover even on a fresh device with no paired peers.
 */

export const WORD_COUNT = 24;

export interface RecoveryPhrase {
  words: string[];
  /** The phrase as a single space-separated string. */
  text: string;
}

/** Generate a fresh 24-word recovery phrase. */
export function generateRecoveryPhrase(): RecoveryPhrase {
  const text = generateMnemonic(wordlist, 256);
  return { words: text.split(' '), text };
}

/** Validate a phrase the user typed back. Checksum-aware. */
export function validateRecoveryPhrase(text: string): boolean {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (normalized.split(' ').length !== WORD_COUNT) return false;
  try {
    return validateMnemonic(normalized, wordlist);
  } catch {
    return false;
  }
}

/**
 * Pick N distinct random word positions for the verified ceremony.
 * The user re-types these specific words from their phrase.
 */
export function pickVerificationIndices(n = 4, total = WORD_COUNT): number[] {
  if (n > total) throw new Error('n must be ≤ total');
  const all = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, n).sort((a, b) => a - b);
}

/**
 * Derive a 32-byte recovery key from a phrase (deterministic). Used to
 * unwrap the server-stored copy of the master key during recovery.
 * Domain-separated from any other key material via the "tirea-recovery:"
 * prefix.
 */
export function recoveryKeyFromPhrase(text: string): Uint8Array {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!validateRecoveryPhrase(normalized)) {
    throw new Error('invalid recovery phrase');
  }
  const entropy = mnemonicToEntropy(normalized, wordlist);
  const buf = new Uint8Array(entropy.length + 16);
  buf.set(new TextEncoder().encode('tirea-recovery:'));
  buf.set(entropy, 16);
  return sha256(buf);
}
