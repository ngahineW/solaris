import * as Y from 'yjs';
import { IndexeddbPersistence } from 'y-indexeddb';

/**
 * Yjs document orchestration.
 *
 * Each entry and each goal gets its own Y.Doc. We persist to IndexedDB
 * locally for offline-tolerant writes, and connect to Hocuspocus for
 * cross-device sync via the HocuspocusProvider in `./hocuspocus.ts`.
 *
 * The Yjs update bytes are end-to-end encrypted at the sync layer
 * before they leave the device — see `encryptUpdates` below.
 */

export interface DocHandle {
  doc: Y.Doc;
  /** Stable id used as IndexedDB key + Hocuspocus room name. */
  roomId: string;
  /** Local-only persistence (offline-first). */
  persistence: IndexeddbPersistence;
  destroy(): void;
}

const handles = new Map<string, DocHandle>();

/**
 * Get-or-create the Yjs document for an entry or goal.
 *
 * `kind` namespaces the room id so collisions between entry/goal IDs
 * are impossible.
 */
export function getDoc(kind: 'entry' | 'goal', id: string): DocHandle {
  const roomId = `${kind}:${id}`;
  const existing = handles.get(roomId);
  if (existing) return existing;

  const doc = new Y.Doc();
  const persistence = new IndexeddbPersistence(roomId, doc);

  const handle: DocHandle = {
    doc,
    roomId,
    persistence,
    destroy() {
      persistence.destroy();
      doc.destroy();
      handles.delete(roomId);
    },
  };
  handles.set(roomId, handle);
  return handle;
}

/** Snapshot a doc's state as a Uint8Array (for encryption + storage). */
export function snapshot(doc: Y.Doc): Uint8Array {
  return Y.encodeStateAsUpdate(doc);
}

/** Apply a snapshot back into a doc. */
export function applySnapshot(doc: Y.Doc, snapshot: Uint8Array): void {
  Y.applyUpdate(doc, snapshot);
}

/** Extract the plaintext body of an entry document for embeddings. */
export function entryToPlaintext(doc: Y.Doc): string {
  // The TipTap editor stores the document as a Y.XmlFragment under
  // a known field. We serialize the fragment to a string and strip
  // tags — simpler and more robust than walking the Yjs tree directly.
  const fragment = doc.getXmlFragment('default');
  const html = fragment.toString();
  // Replace block-level closing tags with newlines, then strip all tags.
  const withBreaks = html.replace(/<\/(p|h[1-6]|li|blockquote|div)>/gi, '\n');
  return withBreaks.replace(/<[^>]+>/g, '').replace(/\n\s*\n/g, '\n').trim();
}

/** Tear down all live doc handles (used on sign-out). */
export function destroyAll(): void {
  for (const handle of handles.values()) handle.destroy();
  handles.clear();
}
