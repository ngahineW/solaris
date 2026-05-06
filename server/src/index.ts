import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { auth } from './routes/auth.js';
import { sync } from './routes/sync.js';
import { llm } from './routes/llm.js';
import { startHocuspocus } from './hocuspocus.js';

/**
 * Tirea backend.
 *
 * One Node process serves three concerns:
 *   - HTTP REST: account / passkey / sync push-pull / LLM proxy.
 *   - WebSocket Hocuspocus: collaborative entry text + goals.
 *   - Encrypted blob storage: opaque ciphertext pinned by (user_id, item_id).
 *
 * The server *cannot read* user data — only encrypted bytes. The single
 * exception is the LLM proxy, which receives plaintext for the duration
 * of one Bedrock call and forwards it without persistence.
 */

const app = new Hono();

app.use('*', logger());
app.use(
  '*',
  cors({
    origin: (origin) => origin ?? '*',
    credentials: true,
  })
);

app.get('/health', (c) => c.json({ ok: true, name: 'tirea-server' }));

app.route('/auth', auth);
app.route('/sync', sync);
app.route('/llm', llm);

const PORT = Number(process.env.PORT ?? 8787);

if (process.env.NODE_ENV !== 'test') {
  // Start the Hocuspocus collab server alongside the HTTP server.
  startHocuspocus(Number(process.env.HOCUSPOCUS_PORT ?? 1234));

  // Hono runs on Node via @hono/node-server in production. For local dev,
  // tsx + @hono/node-server is the recommended path.
  // We import lazily so this file works in both Workers and Node runtimes.
  import('@hono/node-server').then(({ serve }) => {
    serve({ fetch: app.fetch, port: PORT });
    console.log(`tirea-server listening on http://localhost:${PORT}`);
  }).catch(() => {
    // In Workers / edge runtimes, the `serve` import is unavailable;
    // export `app` so the runtime's fetch handler can use it.
  });
}

export default app;
