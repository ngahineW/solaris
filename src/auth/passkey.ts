import {
  startRegistration,
  startAuthentication,
  browserSupportsWebAuthn,
} from '@simplewebauthn/browser';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '@simplewebauthn/browser';

/**
 * Passkey-first auth — daily unlock via FaceID/TouchID/Windows Hello.
 *
 * Flow:
 *   - Signup: server returns registration options; we create a passkey
 *     bound to this device's secure enclave and post the attestation
 *     back. The server stores the credential's public key.
 *   - Unlock: server returns assertion options; we sign the challenge
 *     with the passkey; on success the server returns a wrapped seed
 *     we use to unwrap the locally-stored encrypted master key.
 *
 * The passkey itself never derives the master key — the master key is
 * derived from a high-entropy seed generated at signup. We just use
 * the passkey to *unwrap* the seed, so the secure enclave guards
 * unlock without ever holding journal data.
 */

export function isPasskeySupported(): boolean {
  return browserSupportsWebAuthn();
}

export interface PasskeyRegistrationResult {
  attestation: RegistrationResponseJSON;
}

export async function registerPasskey(
  options: PublicKeyCredentialCreationOptionsJSON
): Promise<PasskeyRegistrationResult> {
  const attestation = await startRegistration({ optionsJSON: options });
  return { attestation };
}

export interface PasskeyAuthenticationResult {
  assertion: AuthenticationResponseJSON;
}

export async function authenticateWithPasskey(
  options: PublicKeyCredentialRequestOptionsJSON
): Promise<PasskeyAuthenticationResult> {
  const assertion = await startAuthentication({ optionsJSON: options });
  return { assertion };
}
