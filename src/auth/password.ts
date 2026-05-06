import { deriveMasterKey, type MasterKey } from '../crypto';

/**
 * Password fallback for devices without passkey support.
 *
 * The user's password derives the master key directly via Argon2id
 * (no intermediate seed). This is functionally equivalent to a hardware
 * wallet's password unlock; the cost is that the password's entropy
 * gates the encryption strength.
 *
 * We do NOT store the password anywhere — it lives only in the unlock
 * input field for the duration of one keystroke + derivation.
 */

export interface PasswordPolicy {
  /** Minimum length. We don't enforce character classes — entropy via length is friendlier. */
  minLength: number;
  /** Soft warning threshold. */
  recommendedLength: number;
}

export const PASSWORD_POLICY: PasswordPolicy = {
  minLength: 12,
  recommendedLength: 16,
};

export function checkPassword(password: string): { ok: true } | { ok: false; reason: string } {
  if (password.length < PASSWORD_POLICY.minLength) {
    return { ok: false, reason: `Use at least ${PASSWORD_POLICY.minLength} characters.` };
  }
  return { ok: true };
}

/** Unlock by deriving the master key from password + the user's salt. */
export async function unlockWithPassword(password: string, salt: Uint8Array): Promise<MasterKey> {
  return deriveMasterKey(password, salt);
}
