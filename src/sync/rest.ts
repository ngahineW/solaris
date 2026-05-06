import type { EncryptedItem, MasterKey } from '../crypto';
import { encryptItem, decryptItem } from '../crypto';

/**
 * REST sync for non-CRDT items: notebook bullets, voice prefs, milestones.
 *
 * These don't need character-level merging like the entry text does, so
 * we use a simpler last-write-wins-with-vector-clocks scheme: each row
 * carries a `vector_clock` (a per-device counter map). On conflict the
 * row with strictly-greater clock wins; concurrent edits prefer the
 * later wall-clock timestamp as a tiebreaker.
 */

export interface SyncableRow<T> {
  id: string;
  table: 'bullet' | 'voice_prefs' | 'milestone' | 'goal_meta' | 'entry_meta';
  payload: T;
  vector_clock: Record<string, number>;
  updated_at: number;
  deleted?: boolean;
}

export interface EncryptedSyncRow {
  id: string;
  table: SyncableRow<unknown>['table'];
  encrypted_payload: EncryptedItem;
  vector_clock: Record<string, number>;
  updated_at: number;
  deleted?: boolean;
}

export function encryptRow<T>(row: SyncableRow<T>, masterKey: MasterKey): EncryptedSyncRow {
  return {
    id: row.id,
    table: row.table,
    encrypted_payload: encryptItem(row.payload, masterKey),
    vector_clock: row.vector_clock,
    updated_at: row.updated_at,
    deleted: row.deleted,
  };
}

export function decryptRow<T>(row: EncryptedSyncRow, masterKey: MasterKey): SyncableRow<T> {
  return {
    id: row.id,
    table: row.table,
    payload: decryptItem<T>(row.encrypted_payload, masterKey),
    vector_clock: row.vector_clock,
    updated_at: row.updated_at,
    deleted: row.deleted,
  };
}

/** Strict-greater check on two vector clocks (LWW conflict resolution). */
export function clockDominates(a: Record<string, number>, b: Record<string, number>): boolean {
  let strictlyGreater = false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const av = a[k] ?? 0;
    const bv = b[k] ?? 0;
    if (av < bv) return false;
    if (av > bv) strictlyGreater = true;
  }
  return strictlyGreater;
}

export function mergeClock(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const k of Object.keys(b)) out[k] = Math.max(out[k] ?? 0, b[k]);
  return out;
}

export interface SyncClient {
  push(rows: EncryptedSyncRow[]): Promise<void>;
  pull(since: number): Promise<EncryptedSyncRow[]>;
}

export class HttpSyncClient implements SyncClient {
  constructor(private baseUrl: string, private getToken: () => Promise<string>) {}

  private async authedFetch(path: string, init?: RequestInit): Promise<Response> {
    const token = await this.getToken();
    return fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        ...(init?.headers ?? {}),
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
  }

  async push(rows: EncryptedSyncRow[]): Promise<void> {
    if (rows.length === 0) return;
    const resp = await this.authedFetch('/sync/push', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
    if (!resp.ok) throw new Error(`push failed: ${resp.status} ${await resp.text()}`);
  }

  async pull(since: number): Promise<EncryptedSyncRow[]> {
    const resp = await this.authedFetch(`/sync/pull?since=${since}`);
    if (!resp.ok) throw new Error(`pull failed: ${resp.status}`);
    const data = (await resp.json()) as { rows: EncryptedSyncRow[] };
    return data.rows;
  }
}
