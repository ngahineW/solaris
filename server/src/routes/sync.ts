import { Hono } from 'hono';
import { z } from 'zod';

/**
 * Sync endpoints for non-CRDT items (notebook bullets, voice prefs,
 * milestones). Entry text + goal documents go via Hocuspocus.
 *
 * The server only ever sees ciphertext — these endpoints route opaque
 * blobs by (account_id, item_id, version, vector_clock).
 */

export const sync = new Hono();

const RowSchema = z.object({
  id: z.string(),
  table: z.enum(['bullet', 'voice_prefs', 'milestone', 'goal_meta', 'entry_meta']),
  encrypted_payload: z.unknown(), // EncryptedItem; opaque to the server
  vector_clock: z.record(z.string(), z.number()),
  updated_at: z.number(),
  deleted: z.boolean().optional(),
});

sync.post('/push', async (c) => {
  const body = await c.req.json();
  const parsed = z.object({ rows: z.array(RowSchema) }).safeParse(body);
  if (!parsed.success) return c.json({ error: 'invalid rows' }, 400);

  // TODO: authenticate via session token; load account_id from token.
  // TODO: upsert each row, applying LWW + vector-clock conflict resolution.
  return c.json({ accepted: parsed.data.rows.length });
});

sync.get('/pull', async (c) => {
  const since = Number(c.req.query('since') ?? '0');
  if (Number.isNaN(since)) return c.json({ error: 'invalid since' }, 400);
  // TODO: select rows where account_id = current && updated_at > since.
  return c.json({ rows: [] });
});
