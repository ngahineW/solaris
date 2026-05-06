/**
 * Tirea local-first SQLite schema.
 *
 * Encrypted columns hold opaque ciphertext (`EncryptedItem` JSON
 * stringified). Plaintext-readable columns are limited to identifiers,
 * timestamps, and version markers — nothing the operator could read
 * even if they got the database file off a stolen device.
 */

export const SCHEMA_SQL = /* sql */ `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Per-user salt for Argon2id master-key derivation. One row per device
-- (this device's view of "this user").
CREATE TABLE IF NOT EXISTS account (
  id TEXT PRIMARY KEY,                  -- account UUID
  salt BLOB NOT NULL,                   -- 16-byte Argon2id salt
  email TEXT,                           -- optional, plaintext
  recovery_phrase_acked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Devices paired to this account (this device + others we've paired with).
CREATE TABLE IF NOT EXISTS device (
  id TEXT PRIMARY KEY,
  public_key BLOB NOT NULL,
  label TEXT,
  is_self INTEGER NOT NULL DEFAULT 0,
  paired_at INTEGER NOT NULL,
  last_seen_at INTEGER
);

-- Journal entries. Each entry has a Yjs document for the editor state
-- AND a derived plaintext snapshot for embedding + retrieval. Both are
-- stored encrypted.
CREATE TABLE IF NOT EXISTS entry (
  id TEXT PRIMARY KEY,
  encrypted_yjs BLOB NOT NULL,           -- ciphertext of Y.Doc snapshot
  encrypted_text TEXT NOT NULL,          -- ciphertext of plaintext snapshot (for embeddings)
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER,
  vector_clock TEXT NOT NULL DEFAULT '{}'
);

-- Per-entry embedding vectors. Encrypted at rest. Loaded into memory
-- as a flat array for similarity search.
CREATE TABLE IF NOT EXISTS embedding (
  entry_id TEXT PRIMARY KEY,
  encrypted_vector TEXT NOT NULL,        -- ciphertext of Float32Array buffer
  model TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (entry_id) REFERENCES entry(id) ON DELETE CASCADE
);

-- The notebook — the small set of bullets Tirea remembers about the
-- user. Stored encrypted; LWW with vector clocks for sync.
CREATE TABLE IF NOT EXISTS bullet (
  id TEXT PRIMARY KEY,
  encrypted_payload TEXT NOT NULL,       -- ciphertext of {text, category, source_entry_ids[], rationale?}
  last_confirmed_at INTEGER NOT NULL,
  archived_at INTEGER,
  supersedes_id TEXT,
  vector_clock TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (supersedes_id) REFERENCES bullet(id) ON DELETE SET NULL
);

-- Voice preferences — one row per account.
CREATE TABLE IF NOT EXISTS voice_prefs (
  id TEXT PRIMARY KEY,
  encrypted_payload TEXT NOT NULL,       -- ciphertext of {length, mode, tone, voiceNotes}
  updated_at INTEGER NOT NULL,
  vector_clock TEXT NOT NULL DEFAULT '{}'
);

-- Goals — first-class documents using the same Yjs editor.
CREATE TABLE IF NOT EXISTS goal (
  id TEXT PRIMARY KEY,
  encrypted_yjs BLOB NOT NULL,           -- ciphertext of Y.Doc snapshot for the goal document
  encrypted_meta TEXT NOT NULL,          -- ciphertext of {title, archived}
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  vector_clock TEXT NOT NULL DEFAULT '{}'
);

-- Milestones — children of goals.
CREATE TABLE IF NOT EXISTS milestone (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL,
  encrypted_payload TEXT NOT NULL,       -- ciphertext of {text, checked, date?}
  position INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  vector_clock TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (goal_id) REFERENCES goal(id) ON DELETE CASCADE
);

-- Pending distillation candidates awaiting weekly review.
CREATE TABLE IF NOT EXISTS pending_bullet (
  id TEXT PRIMARY KEY,
  encrypted_payload TEXT NOT NULL,       -- ciphertext of full candidate
  proposed_at INTEGER NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('weekly', 'remember'))
);

-- Sync queue — items that need to be pushed to the server.
CREATE TABLE IF NOT EXISTS sync_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('upsert', 'delete')),
  enqueued_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_entry_created ON entry(created_at);
CREATE INDEX IF NOT EXISTS idx_entry_updated ON entry(updated_at);
CREATE INDEX IF NOT EXISTS idx_bullet_archived ON bullet(archived_at);
CREATE INDEX IF NOT EXISTS idx_milestone_goal ON milestone(goal_id);
CREATE INDEX IF NOT EXISTS idx_outbox_enqueued ON sync_outbox(enqueued_at);
`;

export const MIGRATIONS: { version: number; sql: string }[] = [
  { version: 1, sql: SCHEMA_SQL },
];
