import {
  generateRecoveryPhrase,
  validateRecoveryPhrase,
  pickVerificationIndices,
  recoveryKeyFromPhrase,
  type RecoveryPhrase,
} from '../crypto';

/**
 * Recovery phrase ceremony state machine.
 *
 * Drives the signup-time + day-7-reinforcement UI: generate phrase →
 * show with calm explanation → verified ceremony (re-type 4 random
 * words) → mark phrase as acknowledged. The phrase itself is never
 * persisted by Tirea.
 */

export type CeremonyState =
  | { kind: 'idle' }
  | { kind: 'shown'; phrase: RecoveryPhrase }
  | { kind: 'verifying'; phrase: RecoveryPhrase; indices: number[] }
  | { kind: 'verified' }
  | { kind: 'failed'; reason: string };

export class RecoveryCeremony {
  state: CeremonyState = { kind: 'idle' };

  /** Step 1: generate and show the phrase. */
  show(): RecoveryPhrase {
    const phrase = generateRecoveryPhrase();
    this.state = { kind: 'shown', phrase };
    return phrase;
  }

  /** Step 2: pick 4 random words for the verified ceremony. */
  startVerification(n = 4): { indices: number[]; phrase: RecoveryPhrase } {
    if (this.state.kind !== 'shown') throw new Error('phrase has not been shown');
    const indices = pickVerificationIndices(n);
    this.state = { kind: 'verifying', phrase: this.state.phrase, indices };
    return { indices, phrase: this.state.phrase };
  }

  /** Step 3: user submits the words at those indices. */
  verify(submitted: string[]): boolean {
    if (this.state.kind !== 'verifying') return false;
    const { phrase, indices } = this.state;
    if (submitted.length !== indices.length) return false;
    for (let i = 0; i < indices.length; i++) {
      const expected = phrase.words[indices[i]];
      const actual = submitted[i].trim().toLowerCase();
      if (expected !== actual) {
        this.state = { kind: 'failed', reason: 'word mismatch' };
        return false;
      }
    }
    this.state = { kind: 'verified' };
    return true;
  }

  reset(): void {
    this.state = { kind: 'idle' };
  }
}

export { validateRecoveryPhrase, recoveryKeyFromPhrase };
