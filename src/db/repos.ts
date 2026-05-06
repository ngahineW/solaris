import { v4 as uuid } from 'uuid';
import type { Database } from 'sql.js';
import type { EncryptedItem, MasterKey } from '../crypto';
import { encryptItem, decryptItem } from '../crypto';
import { persist } from './sqlite';

/**
 * Typed repositories over the SQLite handle.
 *
 * Plaintext shapes are defined here; the storage layer encrypts on
 * write and decrypts on read using the in-memory master key.
 */

export interface Bullet {
  id: string;
  text: string;
  category: 'person' | 'project' | 'preference' | 'arc';
  source_entry_ids: string[];
  rationale?: string;
  last_confirmed_at: number;
  archived_at?: number;
  supersedes_id?: string;
}

export interface VoicePrefs {
  length: 'short' | 'medium' | 'long';
  mode: 'questions' | 'observations' | 'both';
  tone: 'gentle' | 'direct';
  voiceNotes: string;
  updated_at: number;
}

export interface EntryMeta {
  id: string;
  created_at: number;
  updated_at: number;
  archived_at?: number;
}

const now = () => Date.now();

function ciphertextOf(value: unknown, masterKey: MasterKey): string {
  return JSON.stringify(encryptItem(value, masterKey));
}

function plaintextOf<T>(ciphertext: string, masterKey: MasterKey): T {
  return decryptItem<T>(JSON.parse(ciphertext) as EncryptedItem, masterKey);
}

/* -------------------- Bullets -------------------- */

export async function listBullets(db: Database, masterKey: MasterKey): Promise<Bullet[]> {
  const rows = db.exec(
    'SELECT id, encrypted_payload, last_confirmed_at, archived_at, supersedes_id FROM bullet WHERE archived_at IS NULL ORDER BY last_confirmed_at DESC'
  );
  if (!rows[0]) return [];
  return rows[0].values.map((r) => {
    const [id, payload, lastConfirmed, archived, supersedes] = r;
    const inner = plaintextOf<Pick<Bullet, 'text' | 'category' | 'source_entry_ids' | 'rationale'>>(
      payload as string,
      masterKey
    );
    return {
      id: id as string,
      ...inner,
      last_confirmed_at: lastConfirmed as number,
      archived_at: (archived as number | null) ?? undefined,
      supersedes_id: (supersedes as string | null) ?? undefined,
    };
  });
}

export async function upsertBullet(
  db: Database,
  masterKey: MasterKey,
  bullet: Omit<Bullet, 'id' | 'last_confirmed_at'> & { id?: string }
): Promise<string> {
  const id = bullet.id ?? uuid();
  const payload = ciphertextOf(
    {
      text: bullet.text,
      category: bullet.category,
      source_entry_ids: bullet.source_entry_ids,
      rationale: bullet.rationale,
    },
    masterKey
  );
  db.run(
    `INSERT INTO bullet (id, encrypted_payload, last_confirmed_at, archived_at, supersedes_id, vector_clock)
     VALUES (?, ?, ?, ?, ?, '{}')
     ON CONFLICT(id) DO UPDATE SET
       encrypted_payload = excluded.encrypted_payload,
       last_confirmed_at = excluded.last_confirmed_at,
       supersedes_id = excluded.supersedes_id`,
    [id, payload, now(), bullet.archived_at ?? null, bullet.supersedes_id ?? null]
  );
  await persist();
  return id;
}

export async function archiveBullet(db: Database, id: string): Promise<void> {
  db.run('UPDATE bullet SET archived_at = ? WHERE id = ?', [now(), id]);
  await persist();
}

/* -------------------- Voice prefs -------------------- */

const VOICE_PREFS_ID = 'voice-prefs-singleton';

export async function readVoicePrefs(db: Database, masterKey: MasterKey): Promise<VoicePrefs | null> {
  const rows = db.exec('SELECT encrypted_payload FROM voice_prefs WHERE id = ?', [VOICE_PREFS_ID]);
  if (!rows[0]?.values?.[0]) return null;
  return plaintextOf<VoicePrefs>(rows[0].values[0][0] as string, masterKey);
}

export async function writeVoicePrefs(
  db: Database,
  masterKey: MasterKey,
  prefs: VoicePrefs
): Promise<void> {
  const payload = ciphertextOf(prefs, masterKey);
  db.run(
    `INSERT INTO voice_prefs (id, encrypted_payload, updated_at, vector_clock)
     VALUES (?, ?, ?, '{}')
     ON CONFLICT(id) DO UPDATE SET
       encrypted_payload = excluded.encrypted_payload,
       updated_at = excluded.updated_at`,
    [VOICE_PREFS_ID, payload, now()]
  );
  await persist();
}

/* -------------------- Entries -------------------- */

export async function listEntries(db: Database): Promise<EntryMeta[]> {
  const rows = db.exec(
    'SELECT id, created_at, updated_at, archived_at FROM entry ORDER BY updated_at DESC'
  );
  if (!rows[0]) return [];
  return rows[0].values.map(([id, created, updated, archived]) => ({
    id: id as string,
    created_at: created as number,
    updated_at: updated as number,
    archived_at: (archived as number | null) ?? undefined,
  }));
}

export async function createEntry(db: Database, masterKey: MasterKey, plaintext: string): Promise<string> {
  const id = uuid();
  const t = now();
  // Empty Yjs blob placeholder; the editor module fills this on first edit.
  const yjsCipher = ciphertextOf({ kind: 'empty' }, masterKey);
  const textCipher = ciphertextOf(plaintext, masterKey);
  db.run(
    `INSERT INTO entry (id, encrypted_yjs, encrypted_text, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, yjsCipher, textCipher, t, t]
  );
  await persist();
  return id;
}
