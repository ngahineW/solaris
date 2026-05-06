export {
  isPasskeySupported,
  registerPasskey,
  authenticateWithPasskey,
  type PasskeyRegistrationResult,
  type PasskeyAuthenticationResult,
} from './passkey';

export {
  PASSWORD_POLICY,
  checkPassword,
  unlockWithPassword,
  type PasswordPolicy,
} from './password';

export {
  RecoveryCeremony,
  validateRecoveryPhrase,
  recoveryKeyFromPhrase,
  type CeremonyState,
} from './recovery-flow';

export {
  wrapMasterKeyForNewDevice,
  unwrapMasterKeyAfterPairing,
  generateNewDeviceKeys,
  generatePairingCode,
  type PairingPayload,
  type NewDeviceHandshake,
  type PairingResponse,
} from './pairing';
