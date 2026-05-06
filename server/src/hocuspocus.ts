import { Server } from '@hocuspocus/server';

/**
 * Hocuspocus collaborative server for entry text and goal documents.
 *
 * Each room is `entry:<id>` or `goal:<id>`. The server stores Yjs
 * update bytes — the client wraps these in `EncryptedItem` before they
 * arrive, so the persisted bytes are opaque ciphertext.
 *
 * Persistence is wired via the Database extension once a Postgres
 * connection is provisioned (see server/src/db.ts).
 */

let serverInstance: Server | null = null;

export function startHocuspocus(port: number): void {
  if (serverInstance) return;
  serverInstance = new Server({
    port,
    name: 'tirea-collab',
    extensions: [
      // TODO: add @hocuspocus/extension-database with a Postgres backend
      // once the database is provisioned.
    ],
    async onAuthenticate({ token }: { token: string }) {
      // TODO: validate the session token (matches what the HTTP server
      // mints on passkey auth). For now, accept any non-empty token.
      if (!token) throw new Error('missing token');
      return { token };
    },
  });
  serverInstance.listen();
  console.log(`hocuspocus listening on ws://localhost:${port}`);
}
