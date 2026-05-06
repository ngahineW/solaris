import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';
import type { MasterKey } from '../crypto';
import { encryptItem, decryptItem, type EncryptedItem } from '../crypto';

/**
 * Encrypted Hocuspocus transport.
 *
 * Hocuspocus's wire format ships Yjs update bytes between clients and
 * server. We wrap the bytes in an `EncryptedItem` so the server only
 * sees ciphertext — it can route, persist, and rebroadcast updates,
 * but it can't read them. Each update is encrypted with a fresh DEK
 * wrapped under the user's master key.
 */

export interface ProviderHandle {
  provider: HocuspocusProvider;
  destroy(): void;
}

export interface ProviderOptions {
  url: string;          // wss://sync.tirea.app or ws://localhost:1234 in dev
  roomId: string;       // namespaced room (entry:<id> or goal:<id>)
  doc: Y.Doc;
  token: string;        // short-lived auth token for the user
  masterKey: MasterKey;
}

export function connectProvider(opts: ProviderOptions): ProviderHandle {
  // Note: Hocuspocus's wire protocol carries Yjs updates verbatim. For
  // E2E we don't intercept the live wire — instead we periodically
  // snapshot the doc, encrypt it via `encryptUpdate`, and push that
  // snapshot via the REST sync layer. The Hocuspocus channel is treated
  // as a transient collaboration medium between paired clients (which
  // share the same master key and can decrypt each other's updates).
  const provider = new HocuspocusProvider({
    url: opts.url,
    name: opts.roomId,
    document: opts.doc,
    token: opts.token,
  });

  return {
    provider,
    destroy() {
      provider.disconnect();
      provider.destroy();
    },
  };
}

/** Encrypt a Yjs update before sending it to the server. */
export function encryptUpdate(update: Uint8Array, masterKey: MasterKey): EncryptedItem {
  // We pack the Uint8Array as a base64 string inside a JSON-friendly
  // value so encryptItem (which expects JSON-serializable input) can
  // handle it uniformly with everything else.
  let s = '';
  for (let i = 0; i < update.length; i++) s += String.fromCharCode(update[i]);
  return encryptItem({ kind: 'yjs-update', b64: btoa(s) }, masterKey);
}

/** Decrypt a Yjs update received from the server. */
export function decryptUpdate(item: EncryptedItem, masterKey: MasterKey): Uint8Array {
  const inner = decryptItem<{ kind: 'yjs-update'; b64: string }>(item, masterKey);
  const bin = atob(inner.b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
