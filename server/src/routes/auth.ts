import { Hono } from 'hono';
import { z } from 'zod';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '@simplewebauthn/server';

/**
 * Passkey ceremony endpoints.
 *
 * - POST /auth/register/options     → registration challenge for new passkey
 * - POST /auth/register/verify      → verify the registration response
 * - POST /auth/authenticate/options → assertion challenge for unlock
 * - POST /auth/authenticate/verify  → verify the assertion + return session token
 *
 * State (challenge nonces, registered credentials) lives in the database;
 * the calls below sketch the contract — actual persistence is wired in
 * `src/db.ts` once Postgres / D1 is provisioned.
 */

export const auth = new Hono();

const RP_NAME = 'Tirea';
const RP_ID = process.env.RP_ID ?? 'localhost';
const ORIGIN = process.env.ORIGIN ?? 'http://localhost:5173';

auth.post('/register/options', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z
    .object({ accountId: z.string().uuid(), userName: z.string().min(1) })
    .safeParse(body);
  if (!parsed.success) return c.json({ error: 'invalid request' }, 400);
  const { accountId, userName } = parsed.data;

  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID: RP_ID,
    userID: new TextEncoder().encode(accountId),
    userName,
    attestationType: 'none',
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
  });

  // TODO: persist `options.challenge` keyed by accountId for the verify step.
  return c.json(options);
});

auth.post('/register/verify', async (c) => {
  const body = (await c.req.json()) as {
    accountId: string;
    expectedChallenge: string; // looked up server-side in production
    response: RegistrationResponseJSON;
  };

  const verification = await verifyRegistrationResponse({
    response: body.response,
    expectedChallenge: body.expectedChallenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
  });

  if (!verification.verified || !verification.registrationInfo) {
    return c.json({ verified: false }, 400);
  }
  // TODO: persist the credential public key keyed by (accountId, credentialID).
  return c.json({ verified: true });
});

auth.post('/authenticate/options', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z.object({ accountId: z.string().uuid() }).safeParse(body);
  if (!parsed.success) return c.json({ error: 'invalid request' }, 400);

  const options = await generateAuthenticationOptions({
    rpID: RP_ID,
    userVerification: 'preferred',
    // TODO: load this user's registered credentials and pass as allowCredentials.
  });
  // TODO: persist options.challenge keyed by accountId.
  return c.json(options);
});

auth.post('/authenticate/verify', async (c) => {
  const body = (await c.req.json()) as {
    accountId: string;
    expectedChallenge: string;
    response: AuthenticationResponseJSON;
    credentialPublicKey: string; // base64
    counter: number;
    credentialID: string;
  };

  const verification = await verifyAuthenticationResponse({
    response: body.response,
    expectedChallenge: body.expectedChallenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
    credential: {
      id: body.credentialID,
      publicKey: Buffer.from(body.credentialPublicKey, 'base64'),
      counter: body.counter,
    },
  });

  if (!verification.verified) return c.json({ verified: false }, 401);
  // TODO: mint a short-lived session token (JWT) and return it.
  return c.json({ verified: true, token: 'TODO-jwt' });
});

/* -------------------- Account creation + recovery -------------------- */

auth.post('/account/create', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z
    .object({
      salt: z.string(),
      wrappedRecoveryKey: z.string().optional(),
      email: z.string().email().optional(),
    })
    .safeParse(body);
  if (!parsed.success) return c.json({ error: 'invalid request' }, 400);
  // TODO: insert account row, return generated UUID.
  const accountId = crypto.randomUUID();
  return c.json({ accountId });
});

auth.post('/account/recover', async (c) => {
  // TODO: client proves possession of the recovery phrase by signing a
  // challenge with `recoveryKeyFromPhrase`; server returns the
  // recovery-wrapped master-key blob the client uses to bootstrap.
  return c.json({ wrappedMasterKey: '...', salt: '...' }, 501);
});
