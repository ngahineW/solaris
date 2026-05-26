# Tirea — AWS Infrastructure Plan (CDK)

## Context

Tirea is an end-to-end-encrypted AI journaling app in `/Users/ngahinewakefield/Desktop/repos/solaris`. The repo currently targets **Fly.io + Cloudflare R2 + Postgres**, but the marketing brief projects 600–12K paid users in the first 6 months with ~$1.16/user/month Bedrock COGS. The product is privacy-critical: the server must never read user content. Bedrock (Claude) is already AWS, and the company-level compliance story (SOC 2 readiness, GDPR/CCPA) is materially stronger on AWS than on Fly.

This plan re-evaluates the platform choice using the user's stated criteria — **cost, security, scalability** — and lays out a **CDK TypeScript** infrastructure for `us-west-2` with `dev` and `prod` environments. The recommended topology is **serverless HTTP (Lambda + API Gateway HTTP API)** for stateless endpoints plus **ECS Fargate** for the stateful Hocuspocus sync server, behind **CloudFront** for the SPA and marketing site, with **Aurora Serverless v2 PostgreSQL** for metadata and **S3 + KMS** for encrypted blob storage.

---

## Decision rationale — Fly.io vs AWS for Tirea

| Criterion | Fly.io + R2 (current) | AWS (this plan) | Verdict |
|---|---|---|---|
| **Baseline cost (idle)** | ~$15/mo (1 shared VM + small Postgres) | ~$60–80/mo (Aurora SLS v2 min ACU + NAT GW + Fargate task) | Fly cheaper at idle |
| **Cost at 12K paid users** | ~$200–400/mo + Bedrock | ~$200–550/mo + Bedrock | Comparable; <5% of Bedrock spend |
| **E2E encryption story** | Equivalent — both stores treat content as opaque ciphertext | Equivalent | Tie |
| **Compliance maturity (SOC 2, ISO, GDPR DPAs)** | Fly is SOC 2 Type II (limited scope) | AWS has every cert; per-service DPAs; HIPAA-eligible services | **AWS wins** |
| **Bedrock locality** | Cross-cloud egress, extra latency | In-cloud, zero egress, IAM-native | **AWS wins** |
| **Secrets / KMS / audit trail** | Fly secrets, basic | KMS, Secrets Manager, CloudTrail, GuardDuty | **AWS wins** |
| **Websockets / sticky sessions for Hocuspocus** | Native, zero config | Works via ALB target group + sticky cookies; more config | Fly easier |
| **Operational tooling at scale** | Smaller, less mature | Mature observability, autoscaling, DR | **AWS wins** |
| **Lock-in / portability** | Lower (mostly stock OSS) | Higher (use managed services intentionally) | Fly wins |

**Recommendation: AWS.** The marginal cost is negligible at projected scale (infra ≪ Bedrock), and AWS's compliance + security + audit posture is what an E2E-encrypted product trying to win privacy-conscious users actually needs. Fly is the right answer for a hackathon; AWS is the right answer when "we can't read what you write" needs to survive a security questionnaire.

Keep `fly.toml` and `wrangler.toml` in the repo as documented alternatives for solo developer machines, but make AWS the production deployment target.

---

## Architecture

### Request flow — "Ask Companion" (the most sensitive path)

```mermaid
sequenceDiagram
    autonumber
    participant U as User (Browser)
    participant CF as CloudFront
    participant APIGW as API Gateway HTTP API
    participant L as Lambda (/llm proxy)
    participant BR as Bedrock (Claude Sonnet)
    participant LOG as CloudWatch Logs

    Note over U: Entry + retrieved context decrypted locally
    U->>CF: POST /api/llm/companion (TLS, bearer session token, plaintext prompt)
    CF->>APIGW: forward (origin = APIGW)
    APIGW->>L: invoke (validates JWT via Lambda authorizer)
    L->>L: rate-limit check (DynamoDB token bucket)
    L->>BR: InvokeModel (Claude Sonnet, no logging)
    BR-->>L: reply text
    L->>LOG: log {user_id, timestamp, in_tokens, out_tokens} ONLY (no content)
    L-->>APIGW: 200 reply
    APIGW-->>CF: 200
    CF-->>U: reply text
    Note over U: User encrypts reply locally and stores as<br/>CompanionReply block in the entry CRDT
```

### Sync flow — Hocuspocus over websockets

```mermaid
sequenceDiagram
    autonumber
    participant Dev1 as Device A
    participant Dev2 as Device B
    participant ALB as ALB (WSS, sticky)
    participant HP as Hocuspocus (Fargate)
    participant S3 as S3 (encrypted CRDT snapshots)
    participant PG as Aurora PG (metadata)

    Dev1->>ALB: WSS /sync (Bearer session token)
    ALB->>HP: forward (sticky cookie)
    HP->>PG: verify session, load doc metadata
    HP->>S3: GetObject doc_v_latest (ciphertext)
    HP-->>Dev1: initial sync (ciphertext)
    Dev2->>ALB: WSS /sync (same doc)
    ALB->>HP: forward (sticky cookie)
    HP-->>Dev2: initial sync (ciphertext)
    Dev1->>HP: CRDT update (ciphertext)
    HP-->>Dev2: relay update (ciphertext)
    Note over HP: Hocuspocus never sees plaintext.<br/>Persistence is async batched snapshot to S3.
    HP->>S3: PutObject doc_v_N (ciphertext)
```

### Resource topology

```mermaid
flowchart LR
    subgraph Edge
        CF[CloudFront]
        WAF[AWS WAF]
    end

    subgraph Public[Public subnets]
        ALB[ALB - WSS only]
        NAT[NAT Gateway]
    end

    subgraph Private[Private subnets]
        FG[Fargate: Hocuspocus]
        LF[Lambda: /auth /llm /stripe /export]
        SCH[Lambda: scheduled jobs]
    end

    subgraph Data[Data plane]
        PG[(Aurora SLS v2 PostgreSQL)]
        S3B[(S3: encrypted blobs)]
        S3F[(S3: SPA + marketing static)]
        DDB[(DynamoDB: rate limit / sessions)]
        SM[Secrets Manager]
        KMS[KMS CMK]
    end

    subgraph Async
        EB[EventBridge Scheduler]
        SES[SES]
        BR[Bedrock]
    end

    User((User browser)) --> CF
    CF --> WAF --> ALB
    CF --> S3F
    CF -- /api/* --> APIGW[API Gateway HTTP API]
    APIGW --> LF
    ALB --> FG
    FG --> S3B
    FG --> PG
    LF --> PG
    LF --> DDB
    LF --> BR
    LF --> SM
    LF --> SES
    EB --> SCH
    SCH --> SES
    SCH --> PG
    SCH --> BR
    KMS -. encrypts .-> S3B
    KMS -. encrypts .-> PG
    KMS -. encrypts .-> DDB
```

---

## Stack boundaries

Six CDK stacks, deployed per environment (`dev`, `prod`). Things that share a lifecycle share a stack; things with different blast radius split.

| Stack | Contents | Why separate | Removal policy |
|---|---|---|---|
| **NetworkStack** | VPC, 2 AZs, public+private subnets, NAT GW, security groups, VPC endpoints (S3, Bedrock, Secrets Manager) | Foundation — rare changes, breaking it breaks everything | RETAIN |
| **DataStack** | Aurora Serverless v2 cluster, S3 buckets (encrypted-blobs, static-assets, exports), DynamoDB tables, KMS CMK, Secrets Manager entries | Stateful; must survive app rewrites | RETAIN |
| **AppStack** | Lambda functions (`/auth`, `/llm`, `/stripe`, `/export`), API Gateway HTTP API, Fargate cluster + Hocuspocus service, ALB | High-frequency deploys; OK to recreate | DESTROY (stateless) |
| **EdgeStack** *(deployed in us-east-1)* | CloudFront distribution, ACM certificate, WAF web ACL | CloudFront ACM certs MUST live in us-east-1; separate region requires separate stack | DESTROY |
| **JobsStack** | EventBridge Scheduler rules, Lambda functions for trial-end emails / weekly distillation / recovery reminders | Different deploy cadence than user-facing app | DESTROY |
| **ObservabilityStack** | CloudWatch dashboards, alarms (Bedrock spend, Fargate health, error rates, SES bounces), SNS topic for ops alerts | Should survive an app rewrite; one ops surface across env | RETAIN |

Stack inputs/outputs cross via SSM Parameter Store (not CFN exports — exports create deploy-order coupling that hurts later).

---

## Service-by-service rationale

### Compute

- **ECS Fargate (ARM Graviton)** for Hocuspocus. Stateful websockets rule out Lambda; Graviton is ~20% cheaper than x86 for Node workloads. Minimum 1 task; autoscale on CPU + active-connection count (custom CW metric). Sticky sessions via ALB target-group cookie so a device stays on one task for the duration of its session.
- **Lambda + API Gateway HTTP API** for `/auth`, `/llm`, `/stripe-webhook`, `/export`. Stateless, bursty, scales to zero. HTTP API (not REST API) for ~70% lower cost and lower latency. JWT validation via a Lambda authorizer that verifies session tokens against DynamoDB.
- **Lambda + EventBridge Scheduler** for cron jobs. Three scheduled jobs initially: trial-end-day-75 email, trial-end-day-88 email, weekly Sunday distillation (per user). Use Scheduler (not legacy CloudWatch Events rules) for the per-user one-off invocations.

### Data

- **Aurora Serverless v2 PostgreSQL** for metadata: accounts, device pairings, subscription state, blob references, audit log. 0.5–4 ACU range; scales to ~$45/mo at idle. Drizzle ORM already in the codebase — fits cleanly. Snapshots daily, retained 30 days; PITR enabled.
- **S3 + KMS** for encrypted CRDT snapshots (`tirea-blobs-prod`), encrypted user exports (`tirea-exports-prod`), and the SPA/marketing static assets (`tirea-static-prod`). KMS CMK encrypts everything; bucket policies deny non-TLS, deny non-encrypted-put. Versioning on the blobs bucket. Lifecycle: snapshots transition to S3 IA after 30 days, exports auto-delete after 7 days.
- **DynamoDB** (on-demand) for two hot-path tables: `sessions` (session_token → user_id, TTL-based expiry) and `rate_limits` (user_id+endpoint token bucket, TTL 1 minute). On-demand keeps cost near zero at low scale and prevents capacity-planning toil.

### Networking + security

- **VPC** with 2 AZs, public subnets for ALB + NAT, private subnets for Fargate + Lambda. Single NAT gateway in dev (cost-saving); two NAT gateways in prod (AZ-resilient).
- **VPC endpoints** for S3 (gateway, free), Bedrock (interface), Secrets Manager (interface), CloudWatch Logs (interface). Keeps Bedrock traffic off the public internet and reduces NAT cost.
- **AWS WAF** on CloudFront: AWS Managed Rules (Core, Known Bad Inputs, SQLi), plus a custom rate-limit rule for `/api/llm/*` (60 req/min per IP — Bedrock cost protection).
- **IAM** strictly least-privilege. The `/llm` Lambda role has `bedrock:InvokeModel` only on `arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-sonnet-*`. Fargate task role has S3 read/write scoped to the encrypted-blobs bucket prefix only. No wildcard actions anywhere.
- **Bedrock** configured with the zero-data-retention setting (no provisioned throughput v1 — pay-as-you-go is cheaper until you saturate). Guardrails optional in v1.

### Edge

- **CloudFront** in front of everything. The SPA + marketing site serve from the static S3 bucket (OAC, not OAI). `/api/*` paths origin to API Gateway. `/sync` (websocket) origin to the ALB (CloudFront supports WSS as of 2024). One distribution, two behaviors, one cert in us-east-1.
- **Marketing site** is currently a separate Vite-buildable subdirectory. Same CloudFront distribution; subpath routing by behavior (or separate distribution if SEO demands a clean `tirea.app` vs `app.tirea.app` split — defer to product).

### Email

- **SES** in us-west-2 (production access required — request early; sandbox cap is 200/day). All transactional email (trial reminders, recovery confirmations, billing receipts) routes through SES. DKIM + DMARC required.

### Observability

- **CloudWatch metrics + dashboards** for each stack. Critical alarms:
  - Bedrock daily spend > $50/day (`AWS/Usage` metric) → SNS → email + Slack
  - Fargate task unhealthy > 2 minutes → SNS
  - 5xx rate on API Gateway > 1% over 5 min → SNS
  - SES bounce rate > 5% → SNS (deliverability protection)
  - RDS CPU > 80% sustained → SNS
- **X-Ray** enabled on Lambda + ALB target group for end-to-end tracing of the "Ask Companion" path.
- **CloudTrail** management events to S3 (90-day retention) — required for SOC 2 narrative.

---

## Security model — how E2E survives AWS

The cardinal rule: **AWS never holds plaintext journal content at rest**. Where plaintext briefly transits AWS (the `/llm` Lambda), it is in-memory only and not logged.

| Path | Plaintext on AWS? | Where |
|---|---|---|
| Journal write (CRDT update via Hocuspocus) | No | Client encrypts before sending; Hocuspocus relays ciphertext |
| Journal snapshot at rest | No | S3 stores ciphertext only; KMS encrypts the ciphertext blob a second time at rest |
| "Ask Companion" call to Bedrock | **Yes, in-flight only** | Client builds plaintext prompt; Lambda forwards to Bedrock; neither logs the body; Bedrock has zero-data-retention |
| Weekly distillation | **Yes, in-flight only** | Same model as "Ask Companion" but server-initiated; client must have opted in and pre-shared a short-lived decryption capability (design TBD — flagged below) |
| Export | No | Client requests pre-signed PUT URL; client uploads encrypted tarball; client shares download URL |

**Open design question flagged for follow-up:** the weekly distillation currently described in marketing implies the server can read entries to produce the digest. That's incompatible with strict E2E unless the client triggers the distillation locally. I recommend pushing distillation to a **client-side scheduled background task** (browser ServiceWorker or PWA periodic sync) rather than a server cron — preserves the privacy story. This is a product decision, not an infra one, but it changes whether JobsStack needs a distillation Lambda. The plan defers this Lambda until the product flow is finalized.

---

## Auth + session model (deep dive)

The auth design has to satisfy three constraints simultaneously: **(1)** the server never sees plaintext journals, **(2)** users can sync across devices they own, **(3)** users can recover from total device loss. The standard "passkey + JWT" pattern doesn't solve constraint 1, and the standard "client-side encryption + password" pattern doesn't solve constraint 3 without making passwords mandatory. The design below uses a layered key hierarchy with the passkey as the device-side wrapper and a 24-word phrase as the offline backup.

### Key hierarchy

```
┌─────────────────────────────────────────────────────────┐
│                  Master Key (MK)                        │
│           32 random bytes, generated on first signup    │
│           NEVER leaves the user's device unencrypted    │
└────────────┬────────────────────────────┬───────────────┘
             │                            │
   wraps with device_key            wraps with recovery_key
             │                            │
             ▼                            ▼
   ┌─────────────────┐          ┌──────────────────────┐
   │  wrapped_mk     │          │ recovery_wrapped_mk  │
   │  (per device)   │          │ (stored on server)   │
   │  stored locally │          │                      │
   └─────────────────┘          └──────────────────────┘

   device_key = WebAuthn-PRF(passkey, "tirea-mk-wrap-v1")
                — PRF extension preferred; falls back to
                  password-derived key (scrypt) if unsupported

   recovery_key = scrypt(24-word phrase, recovery_salt, N=2^17)
```

Encrypting a journal entry: client generates a random per-entry data encryption key (DEK), encrypts the entry blob with the DEK (AES-256-GCM), then wraps the DEK with MK. The wrapped DEK rides alongside the entry ciphertext. Re-keying MK in future = re-wrap each DEK, not re-encrypt every entry.

### Flow 1 — First-time signup

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant C as Client (Browser)
    participant API as /api/auth/register (Lambda)
    participant PG as Aurora PG
    participant DDB as DynamoDB tirea-sessions

    U->>C: Open app, click "Create account"
    C->>C: Generate MK (32 random bytes)
    C->>U: Prompt WebAuthn passkey create (with PRF ext)
    U-->>C: Passkey credential + PRF secret
    C->>C: device_key = HKDF(PRF, "tirea-mk-wrap-v1")
    C->>C: wrapped_mk = AES-GCM(device_key, MK)
    C->>C: Generate 24-word phrase (256 bits BIP39)
    C->>U: Display phrase — "Write this down NOW"
    U-->>C: Confirms phrase saved
    C->>C: recovery_key = scrypt(phrase, salt)
    C->>C: recovery_wrapped_mk = AES-GCM(recovery_key, MK)
    C->>API: POST {passkey_pubkey, credential_id,<br/>recovery_wrapped_mk, recovery_salt,<br/>email_optional, device_label}
    API->>PG: INSERT account, device (user_id, credential)
    API->>DDB: PutItem session_token → {user_id, device_id, TTL}
    API-->>C: 201 {user_id, session_token}
    C->>C: Store {user_id, wrapped_mk, device_id} in IndexedDB
    Note over C: wrapped_mk is what unlocks MK on this device.<br/>Without the passkey, wrapped_mk is opaque ciphertext.
```

### Flow 2 — Login (returning device)

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as /api/auth/login
    participant PG as Aurora PG
    participant DDB as tirea-sessions

    C->>C: Read user_id + wrapped_mk from IndexedDB
    C->>API: POST /auth/login/challenge {user_id}
    API->>PG: SELECT credentials for user
    API-->>C: WebAuthn challenge + allowed credentials
    C->>C: WebAuthn assertion (with PRF ext)
    C->>C: device_key = HKDF(PRF, "tirea-mk-wrap-v1")
    C->>C: MK = AES-GCM-decrypt(device_key, wrapped_mk)
    Note over C: MK now in memory. Server never sees MK.
    C->>API: POST /auth/login/verify {assertion}
    API->>PG: verify signature
    API->>DDB: PutItem new session_token
    API-->>C: {session_token, expires_at}
```

### Flow 3 — Adding a new device (QR pairing)

The QR flow is the privacy-preserving way to extend MK access to a new device without ever putting MK on the server. It's a Diffie-Hellman key exchange between the two devices, brokered through the server, where the server sees only ephemeral public keys.

```mermaid
sequenceDiagram
    autonumber
    participant A as Device A (existing, logged in, has MK)
    participant SRV as /api/pair (Lambda)
    participant B as Device B (new)

    Note over A: User taps "Add a device"
    A->>A: Generate (eph_sk_A, eph_pk_A) — X25519
    A->>SRV: POST /pair/init {eph_pk_A, user_id}
    SRV-->>A: {pair_token, expires_in: 300}
    A->>A: Render QR { pair_token, eph_pk_A }
    B->>B: Scan QR → has {pair_token, eph_pk_A}
    B->>B: Generate (eph_sk_B, eph_pk_B)
    B->>B: shared = X25519(eph_sk_B, eph_pk_A); pair_key = HKDF(shared, pair_token)
    B->>B: User creates passkey on Device B
    B->>SRV: POST /pair/claim {pair_token, eph_pk_B,<br/>new_passkey_pubkey, new_credential_id}
    SRV->>SRV: Store partial pair state (TTL 5 min)
    SRV-->>B: 202 (wait for delivery)
    A->>SRV: GET /pair/status/{pair_token} (polled)
    SRV-->>A: {eph_pk_B, new_credential_id}
    A->>A: shared = X25519(eph_sk_A, eph_pk_B); pair_key = HKDF(shared, pair_token)
    A->>A: pair_wrapped_mk = AES-GCM(pair_key, MK)
    A->>SRV: POST /pair/deliver {pair_token, pair_wrapped_mk}
    SRV->>SRV: Store pair_wrapped_mk (TTL 5 min)
    B->>SRV: GET /pair/secret/{pair_token} (polled)
    SRV-->>B: {pair_wrapped_mk}
    B->>B: MK = AES-GCM-decrypt(pair_key, pair_wrapped_mk)
    B->>B: device_key_B = HKDF(passkey_B PRF, "tirea-mk-wrap-v1")
    B->>B: wrapped_mk_B = AES-GCM(device_key_B, MK)
    B->>B: Store {user_id, wrapped_mk_B, device_id} locally
    B->>SRV: POST /pair/complete {pair_token, device_label}
    SRV->>SRV: INSERT device row, DELETE pair record, issue session_token
    SRV-->>B: {session_token}
```

Critical properties: the server only ever holds `pair_token`, `eph_pk_A`, `eph_pk_B`, and the short-lived `pair_wrapped_mk` ciphertext. It cannot derive `pair_key` because it doesn't have either secret key. The pair_wrapped_mk has a 5-minute TTL and is auto-deleted by DynamoDB after delivery.

The 6-digit code variant is the same flow but B-initiates: B generates the pair_token + eph_pk_B, server returns a 6-digit code that maps to them, user reads the code into A, A fetches eph_pk_B by code, rest of the flow proceeds. Used when QR is impractical (desktop ↔ desktop, accessibility).

### Flow 4 — Recovery from total device loss

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant C as New device
    participant API as /api/auth/recover
    participant SES as SES
    participant PG as Aurora PG

    U->>C: Open app, "I lost my devices"
    C->>API: POST /recover/init {email}
    API->>PG: SELECT user_id by email
    API->>SES: Send {email_verify_code} (6 digit, TTL 15 min)
    SES-->>U: Email with code
    U->>C: Enter code
    C->>API: POST /recover/verify {email, code}
    API->>API: Validate code
    API->>PG: SELECT recovery_salt, recovery_wrapped_mk
    API-->>C: {user_id, recovery_salt, recovery_wrapped_mk,<br/>recovery_session_token (one-shot)}
    C->>U: Prompt "Enter your 24-word phrase"
    U-->>C: 24 words
    C->>C: recovery_key = scrypt(phrase, recovery_salt)
    C->>C: MK = AES-GCM-decrypt(recovery_key, recovery_wrapped_mk)
    Note over C: If decrypt fails → wrong phrase, no leakage to server.
    C->>U: Prompt new passkey on this device
    C->>C: device_key = HKDF(new passkey PRF, "tirea-mk-wrap-v1")
    C->>C: wrapped_mk = AES-GCM(device_key, MK)
    C->>API: POST /recover/complete {recovery_session_token,<br/>new_passkey_pubkey, new_credential_id, device_label}
    API->>PG: REVOKE all previous device credentials (security)
    API->>PG: INSERT new device row
    API-->>C: {session_token}
    Note over PG: Old devices are kicked off. User must re-pair them if found.
```

**Email verification is required for recovery** to prevent enumeration attacks: an attacker with a stolen phrase needs to also control the email to actually retrieve `recovery_wrapped_mk`. Email-less accounts (privacy-maxxing users) can opt out of recovery entirely — their phrase + the phrase alone won't recover; they need to use the user_id they wrote down at signup.

### Session model — choice and shape

**Decision: opaque session tokens in DynamoDB**, not JWT. Rationale:

- Instant revocation is a hard requirement (Log out all devices, security-incident response, account deletion).
- JWT-with-blocklist gives the worst of both worlds — DB hit per request anyway, plus complexity.
- DynamoDB on-demand cost at projected scale: 12K users × ~50 req/day × 30 days = 18M reads/mo × $0.25/M = $4.50/mo. Negligible.
- The session table doubles as the device registry — same `device_id` keys "active sessions" and "devices listed on /settings".

Schema:

```
Table: tirea-sessions-{env}
  PK: session_token (S, 32-byte base64url)
  Attributes:
    user_id              (S)
    device_id            (S)
    device_label         (S)   -- "iPhone 15", "MacBook Pro"
    credential_id        (S)   -- passkey credential used to mint this session
    created_at           (N)   -- epoch ms
    last_used_at         (N)   -- epoch ms, updated lazily (>5 min gap)
    expires_at           (N)   -- epoch ms, set as TTL attribute
    ip_first_seen        (S)   -- diagnostic only
    user_agent_first_seen (S)
  GSI: user_id-index
    PK: user_id, SK: created_at
    Projection: ALL (needed for /settings device list)
  TTL attribute: expires_at
  Encryption: KMS CMK (data plane key)
```

Session lifetime: 30 days idle, 90 days absolute. Refreshed implicitly on use (last_used_at update); explicit refresh endpoint not needed.

### Lambda authorizer for API Gateway

Every `/api/*` Lambda is fronted by a Lambda authorizer (REQUEST type, 300s cache):

1. Authorizer pulls `Authorization: Bearer <token>` from headers.
2. `GetItem` on `tirea-sessions` by `session_token`.
3. If missing or expired, return `{ isAuthorized: false }`.
4. Async fire-and-forget `UpdateItem` on `last_used_at` if last update >5 min ago.
5. Return `{ isAuthorized: true, context: { user_id, device_id, credential_id } }`.

APIGW caches the result keyed by the Authorization header for 300 seconds, so under sustained load the authorizer is hit ~1× per 5 min per token, not per request.

### Hocuspocus authentication

Hocuspocus runs an `onAuthenticate` hook on each connection:

1. Client opens `wss://api.tirea.app/sync?token=<session_token>` (token in query param; ALB sticky-session cookie tracks the connection on the Fargate task).
2. Hook does `GetItem` on `tirea-sessions`. If valid, attach `{ user_id, device_id }` to the connection context.
3. Document name in Yjs = `user:{user_id}:doc:{doc_id}`. The hook authorizes only `user_id` matches the path's user_id.
4. On disconnect, no state cleanup needed — DynamoDB session row stays until TTL.

### Threat model

| Threat | Mitigation | Residual risk |
|---|---|---|
| AWS account compromised (control plane) | Server has only ciphertext + key-wrapping ciphertext; MK never present | Attacker can see metadata (timestamps, entry counts, billing). Cannot read entries. |
| One device stolen (passkey + wrapped_mk on it) | Remote sign-out via /settings → DynamoDB delete; device-level revocation in Aurora `devices` table also marks credential_id invalid | If device unlocked at theft time, attacker has session for that session's lifetime — accepted risk; user must remote-revoke quickly |
| Phrase compromised (offline attacker has 24 words) + email compromised | Email + phrase = full account takeover via recovery flow | Catastrophic for the user; signup UX must emphasize phrase as the most sensitive credential |
| Phrase compromised but email NOT compromised | Email verification gate prevents recovery flow | Attacker has phrase but cannot reach `recovery_wrapped_mk` |
| Brute-force attacker on a stolen `recovery_wrapped_mk` (e.g., insider exfiltrates DB row) | scrypt with N=2^17 (~100ms per attempt single-thread); 256-bit BIP39 phrase = 2^256 search space | Effectively infeasible. Mention "we use scrypt" in the privacy doc for sophistication signaling |
| Lambda authorizer cache returns stale-but-revoked token | 300s cache window | Up to 5-minute revocation latency. Acceptable for non-emergency revoke. For emergency revoke (security incident), invalidate at the Aurora `devices.revoked_at` level and have Lambdas double-check that flag on sensitive ops |
| Malicious browser extension reads MK from memory | Out of scope; document in privacy posture as "your device's security is your responsibility" | User-side concern; we can offer optional in-app autolock after N minutes idle |
| Bedrock proxy leaks plaintext to logs | Code review + explicit `LOG_BODY=false` env var; structured log schema does not include body field | Bug risk; mitigated by Lambda Powertools schema validation on logs in CI |

### Open auth decisions (resolve before implementation)

1. **PRF-extension support fallback.** WebAuthn PRF is well-supported on iCloud Passkeys + Chrome on Android + 1Password, but not universal. Fallback: require a password at signup if PRF unsupported, use PBKDF2/scrypt-derived `device_key` from password. Decide whether to gate signup on PRF support or always require a fallback password.
2. **Email-less accounts.** If we allow signup without email, recovery has no challenge factor — we'd be relying on phrase alone, and offline phrase exposure → silent takeover. Recommend: email is required at signup; we never marketing-spam it.
3. **Multi-account on one device.** Out of scope for v1. IndexedDB stores a single `wrapped_mk`; design assumes one account per device.
4. **Session revocation propagation to Hocuspocus.** Active websocket connections need to be force-closed when a session is revoked. Either: poll session validity per-N-minutes in the Hocuspocus hook, or publish revocation events via SNS → Hocuspocus subscribes via in-memory subscription. Defer to implementation; poll-per-5-minutes is the simpler v1.

---

## Data model + migrations (Aurora Serverless v2)

### Storage decomposition — where each kind of data lives

| Kind | Store | Why there |
|---|---|---|
| Account, devices, subscriptions, audit log | **Aurora PostgreSQL** | Relational queries (joins for `/settings`, audit reporting), strong consistency, transactions for subscription state transitions |
| Encrypted CRDT snapshots (the actual journal payloads) | **S3** with KMS CMK | Cheap per-GB, versioned, blob-shaped; Postgres `bytea` would balloon disk and backup size |
| Snapshot references (S3 key, content hash, wrapped DEK) | **Aurora** (`blob_refs` table) | Lets queries answer "list my entries" without S3 LIST calls; the actual ciphertext stays in S3 |
| Sessions (token → user_id, TTL-driven cleanup) | **DynamoDB** | Hot-path lookups, TTL auto-expiry, on-demand scale, isolation from relational schema migrations |
| Pair tokens (short-lived device-pairing state) | **DynamoDB** | 5-minute TTL is what DynamoDB does best; no relations to other tables |
| Rate-limit token buckets | **DynamoDB** | Per-user counters with 60s TTL; high write rate; atomic update expressions |

The principle: **relational data and stuff you query → Aurora. Time-bounded ephemeral key-value → DynamoDB. Bulk ciphertext → S3.** Each store earns its place.

### Postgres schema — Drizzle definitions

The server already uses Drizzle ORM. Schema lives in `server/db/schema.ts`. Below is the v1 shape (every table also has `created_at TIMESTAMPTZ DEFAULT now()` and `updated_at` where mutated):

```typescript
// server/db/schema.ts
import {
  pgTable, uuid, text, timestamp, bigint, integer, bytea,
  jsonb, boolean, pgEnum, uniqueIndex, index,
} from "drizzle-orm/pg-core";

export const subscriptionTierEnum = pgEnum("subscription_tier", ["free", "companion"]);
export const subscriptionStatusEnum = pgEnum("subscription_status",
  ["trialing", "active", "past_due", "canceled", "incomplete"]);
export const auditEventEnum = pgEnum("audit_event", [
  "account.created", "account.deleted",
  "device.added", "device.revoked", "device.recovered",
  "auth.login_success", "auth.login_failed",
  "subscription.started", "subscription.canceled",
  "export.requested",
]);

// ──────────────────────────────────────────────────────────────────────
// accounts — one row per user. NO plaintext journal content.
// ──────────────────────────────────────────────────────────────────────
export const accounts = pgTable("accounts", {
  user_id: uuid("user_id").primaryKey().defaultRandom(),
  email: text("email").unique(),                          // nullable — privacy-maxxing users opt out
  recovery_salt: bytea("recovery_salt").notNull(),        // 16 bytes for scrypt
  recovery_wrapped_mk: bytea("recovery_wrapped_mk").notNull(),  // AES-GCM ciphertext
  trial_started_at: timestamp("trial_started_at", { withTimezone: true }),
  trial_ends_at: timestamp("trial_ends_at", { withTimezone: true }),
  subscription_tier: subscriptionTierEnum("subscription_tier").default("free").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  deleted_at: timestamp("deleted_at", { withTimezone: true }),  // soft delete
}, (t) => ({
  emailIdx: uniqueIndex("accounts_email_idx").on(t.email).where(sql`${t.deleted_at} IS NULL`),
  tierIdx: index("accounts_tier_idx").on(t.subscription_tier),
}));

// ──────────────────────────────────────────────────────────────────────
// devices — one row per registered device (passkey credential). User
// can have N devices; revoking a device sets revoked_at.
// ──────────────────────────────────────────────────────────────────────
export const devices = pgTable("devices", {
  device_id: uuid("device_id").primaryKey().defaultRandom(),
  user_id: uuid("user_id").notNull().references(() => accounts.user_id, { onDelete: "cascade" }),
  device_label: text("device_label").notNull(),                 // "iPhone 15", "MacBook"
  credential_id: text("credential_id").notNull(),               // WebAuthn credential ID (base64url)
  public_key: bytea("public_key").notNull(),                    // COSE-encoded public key
  signature_counter: bigint("signature_counter", { mode: "number" }).default(0),
  transports: text("transports").array(),                       // ["internal","hybrid","usb"]
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  last_seen_at: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  revoked_at: timestamp("revoked_at", { withTimezone: true }),
}, (t) => ({
  credIdx: uniqueIndex("devices_credential_idx").on(t.credential_id),
  userIdx: index("devices_user_idx").on(t.user_id),
  activeIdx: index("devices_active_idx").on(t.user_id).where(sql`${t.revoked_at} IS NULL`),
}));

// ──────────────────────────────────────────────────────────────────────
// subscriptions — Stripe state mirror. ONE row per active subscription;
// past canceled subscriptions stay for billing history.
// ──────────────────────────────────────────────────────────────────────
export const subscriptions = pgTable("subscriptions", {
  subscription_id: uuid("subscription_id").primaryKey().defaultRandom(),
  user_id: uuid("user_id").notNull().references(() => accounts.user_id, { onDelete: "cascade" }),
  stripe_customer_id: text("stripe_customer_id").notNull(),
  stripe_subscription_id: text("stripe_subscription_id").notNull(),
  status: subscriptionStatusEnum("status").notNull(),
  plan: text("plan").notNull(),                                  // "monthly" | "yearly"
  founder_cohort: boolean("founder_cohort").default(false).notNull(),
  current_period_start: timestamp("current_period_start", { withTimezone: true }).notNull(),
  current_period_end: timestamp("current_period_end", { withTimezone: true }).notNull(),
  cancel_at_period_end: boolean("cancel_at_period_end").default(false).notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  stripeSubIdx: uniqueIndex("subs_stripe_sub_idx").on(t.stripe_subscription_id),
  userStatusIdx: index("subs_user_status_idx").on(t.user_id, t.status),
  stripeCustIdx: index("subs_stripe_cust_idx").on(t.stripe_customer_id),
}));

// ──────────────────────────────────────────────────────────────────────
// documents — top-level entry containers. Title is ENCRYPTED (under MK)
// because even titles can leak. Latest_blob_id points to S3 snapshot.
// ──────────────────────────────────────────────────────────────────────
export const documents = pgTable("documents", {
  doc_id: uuid("doc_id").primaryKey().defaultRandom(),
  user_id: uuid("user_id").notNull().references(() => accounts.user_id, { onDelete: "cascade" }),
  title_ciphertext: bytea("title_ciphertext"),                  // nullable — optional encrypted title
  doc_type: text("doc_type").default("entry").notNull(),        // "entry" | "remember_notebook" | "voice_inference"
  latest_blob_id: uuid("latest_blob_id"),                       // FK added below; intentionally not strict
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deleted_at: timestamp("deleted_at", { withTimezone: true }),
}, (t) => ({
  userUpdatedIdx: index("docs_user_updated_idx").on(t.user_id, t.updated_at),
  userTypeIdx: index("docs_user_type_idx").on(t.user_id, t.doc_type),
}));

// ──────────────────────────────────────────────────────────────────────
// blob_refs — S3 object pointers. The actual ciphertext lives in S3.
// wrapped_dek lets each entry have its own DEK wrapped under MK.
// ──────────────────────────────────────────────────────────────────────
export const blob_refs = pgTable("blob_refs", {
  blob_id: uuid("blob_id").primaryKey().defaultRandom(),
  user_id: uuid("user_id").notNull().references(() => accounts.user_id, { onDelete: "cascade" }),
  doc_id: uuid("doc_id").notNull().references(() => documents.doc_id, { onDelete: "cascade" }),
  s3_key: text("s3_key").notNull(),                              // "users/{user_id}/docs/{doc_id}/v/{ts}"
  s3_version_id: text("s3_version_id"),                          // S3 version for immutable history
  content_hash: text("content_hash").notNull(),                  // SHA-256 of ciphertext, for integrity
  byte_size: integer("byte_size").notNull(),
  wrapped_dek: bytea("wrapped_dek").notNull(),                   // DEK encrypted with MK
  is_latest: boolean("is_latest").default(true).notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  s3KeyIdx: uniqueIndex("blob_refs_s3key_idx").on(t.s3_key),
  docLatestIdx: index("blob_refs_doc_latest_idx").on(t.doc_id, t.is_latest).where(sql`${t.is_latest} = true`),
  userCreatedIdx: index("blob_refs_user_created_idx").on(t.user_id, t.created_at),
}));

// ──────────────────────────────────────────────────────────────────────
// audit_log — append-only event stream. NEVER store entry content here.
// Used for SOC 2 narrative + abuse investigation + user "your activity".
// ──────────────────────────────────────────────────────────────────────
export const audit_log = pgTable("audit_log", {
  audit_id: uuid("audit_id").primaryKey().defaultRandom(),
  user_id: uuid("user_id").references(() => accounts.user_id, { onDelete: "set null" }),
  event: auditEventEnum("event").notNull(),
  event_data: jsonb("event_data"),                               // structured, NEVER includes plaintext entry data
  ip: text("ip"),
  user_agent: text("user_agent"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userCreatedIdx: index("audit_user_created_idx").on(t.user_id, t.created_at),
  eventCreatedIdx: index("audit_event_created_idx").on(t.event, t.created_at),
}));
```

Notes on the schema:

- **No plaintext journal columns anywhere.** `title_ciphertext`, `wrapped_dek`, `recovery_wrapped_mk` are all opaque ciphertext to Postgres. Aurora's KMS encryption-at-rest is a second layer; the first layer (MK in user's head) is what makes the privacy promise unbreakable from AWS's side.
- **Soft delete via `deleted_at`** on accounts and documents — actual data purge runs via a scheduled job 30 days after delete (window for user "undo"). Hard delete cascades blob_refs and triggers S3 lifecycle for the underlying objects.
- **`blob_refs.is_latest` flag** with a partial index lets the common query "give me current state of all my docs" stay O(N_docs) instead of needing a `MAX(created_at)` aggregate.
- **`audit_log.user_id` ON DELETE SET NULL** so deleting an account doesn't lose the audit trail — important for legal/compliance discovery.
- **No `passkey_credentials` separate table.** Each device row owns exactly one credential; the 1:1 mapping doesn't justify a join.

### DynamoDB tables (separate from Postgres)

```typescript
// CDK definitions (already in CDK construct sketches section above)

// tirea-sessions-{env}
//   PK: session_token (S)
//   Attrs: user_id, device_id, device_label, credential_id, expires_at (TTL),
//          created_at, last_used_at, ip_first_seen, user_agent_first_seen
//   GSI: user_id-index → for "list my active sessions"

// tirea-pair-tokens-{env}
//   PK: pair_token (S)
//   Attrs: user_id, eph_pk_a, eph_pk_b, pair_wrapped_mk, new_credential_id,
//          new_passkey_pubkey, status, expires_at (TTL = created_at + 300s)
//   No GSI needed — only ever GetItem by pair_token

// tirea-rate-limits-{env}
//   PK: bucket_key (S)  e.g. "user:abc123:llm:companion:2026-05-26T14"
//   Attrs: count (N), updated_at, expires_at (TTL = 60s after window)
//   Updated with atomic UpdateItem ADD count :1
```

### Connection pooling — RDS Proxy

Lambda + Aurora is a classic footgun: each cold-start Lambda opens a fresh Postgres connection; Aurora's connection limit (~100 at low ACU) gets exhausted under bursty load. **Use RDS Proxy** in front of the cluster.

- RDS Proxy endpoint is what Lambda connects to (via `DATABASE_URL` secret).
- Hocuspocus on Fargate also connects through RDS Proxy — long-lived connections benefit less, but uniform connection management is worth it.
- IAM auth at the proxy level (not Postgres-level passwords) means rotation is free.
- Cost: ~$13/instance-month; one proxy instance covers v1 traffic.

### Migration strategy

Drizzle migrations live in `server/db/migrations/`. Migration discipline:

1. **Forward-only.** No down migrations. To undo, write a new forward migration.
2. **Two-phase destructive changes.** Dropping a column requires two deploys:
   - Deploy 1: stop writing/reading the column (code change only).
   - Deploy 2: drop the column (migration).
   The interlock avoids "wait, what — we still need that column" rollback panic.
3. **Additive changes are free.** Adding a nullable column, a new index, a new table — single deploy.
4. **NOT NULL on existing columns requires backfill.** Add as nullable → backfill → switch to NOT NULL in a follow-up migration.
5. **Snapshot before risky migrations.** Manual `aws rds create-db-cluster-snapshot` before any migration that touches existing rows non-trivially.

### Migration execution pattern (CDK)

The cleanest pattern that works with Aurora Serverless v2:

```mermaid
flowchart LR
    GHA[GitHub Actions: cdk deploy] --> CFN[CFN Stack Update]
    CFN --> CR[Custom Resource Lambda]
    CR --> RT[ECS RunTask:<br/>migration container]
    RT --> RDS[(Aurora SLS v2)]
    RT --> CR
    CR --> CFN
    CFN --> DONE[Stack Update Complete]
```

- A custom resource Lambda fires after AppStack deploys.
- The Lambda calls `ecs.runTask` on the same Fargate cluster used for Hocuspocus, but with a separate task definition (`tirea-migrator`) whose entrypoint is `drizzle-kit migrate`.
- Task runs once, exits 0 (success) or non-zero (failure). Failure rolls back the CFN stack update.
- The migrator task uses the same VPC and SG as Hocuspocus, so it can reach Aurora through RDS Proxy.

Why not Lambda directly for migrations? `drizzle-kit` shells out, needs the migrations directory, and migrations can run >15 minutes for some operations. A Fargate task has 30-day max runtime and direct access to the migration files bundled in the image.

For local dev:

```bash
cd server && pnpm drizzle-kit migrate
```

points at a local Postgres in Docker (already in repo's `.env.example`).

### Rollback strategy by failure mode

| Failure | Recovery |
|---|---|
| Migration fails (CFN custom resource non-zero) | CFN rolls back AppStack; Aurora is untouched if migration was atomic, or PITR if it wasn't. Investigate, write fix-forward migration, redeploy. |
| Migration succeeds but app code is wrong | Roll forward — deploy fixed code. Aurora doesn't need to revert. |
| Data corruption from bad migration (rows mutated wrongly) | Aurora PITR to the timestamp before the migration. Loses any writes between then and now — accept loss, communicate to users if needed. |
| Whole cluster lost (region issue) | Restore latest snapshot to new cluster in same region or different AZ. S3 + DynamoDB are multi-AZ by default; no separate restore needed. Cross-region snapshot copy is a v2 enhancement. |
| Bad code in prod (no migration involved) | CodeDeploy / ECS deployment circuit breaker auto-rolls back failed deploys (configured in HocuspocusService construct). Lambda has alias-based rollback via APIGW stage. |

### Backup retention

- **Aurora:** PITR enabled (5 minute granularity, default 7-day retention). Automated daily snapshots retained 30 days (prod) / 7 days (dev). Manual snapshots before risky migrations, retained indefinitely until pruned.
- **S3 blobs bucket:** versioning enabled, noncurrent versions transition to Glacier after 90 days, deleted after 365 days. Cross-region replication deferred to v2.
- **DynamoDB:** point-in-time recovery enabled on `tirea-sessions` (prod). Pair-tokens and rate-limits don't need PITR — they're ephemeral.
- **KMS:** AWS handles key durability. Keys are MultiRegion=false in v1 (single region); deletion protection 30-day pending window.

### Open data-model decisions (resolve before implementation)

1. **Do voice inference and remember notebooks live in the same `documents` table or separate tables?** Same table with `doc_type` enum is the v1 plan — simpler queries, fewer migrations. Split later if access patterns diverge.
2. **Where do `episodic retrieval` encrypted vectors live?** Marketing says "encrypted vectors stay on device" — so they're never persisted on the server. If a backup mechanism is needed (user loses device but not phrase), vectors would need to be encrypted with MK and stored as blob_refs with `doc_type = 'vectors'`. Defer to product decision on whether vectors are backed up at all.
3. **Stripe customer-creation timing.** Either create Stripe customer at signup (cleaner) or at trial-start (one fewer Stripe API call for users who bounce). Recommend signup — keeps Stripe state and Postgres state in sync from day 0.
4. **Email change flow.** Not in v1 scope. When added, will need email-verification flow + audit_log entry. Mention in v2 roadmap.

---

## Bedrock cost controls + abuse mitigation

Bedrock is **the** variable cost line for Tirea — ~$1.16/user/month at projected scale, dominating infrastructure by ~30x. A single misbehaving client (legitimate runaway loop, compromised session, account farming) can balloon a month's costs by orders of magnitude. This section is the most important defensive layer in the system, alongside E2E encryption.

The strategy is **defense in depth across four layers**: subscription tier gate (cheapest, fail-fast), per-user rate limit (DynamoDB token bucket), per-account spend cap (rolling 24h Bedrock dollars), org-wide circuit breaker (kill switch if total spend exceeds budget). Each layer has a different scope and cost.

### Request flow with all four gates

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant APIGW as API Gateway
    participant AUTH as Lambda Authorizer
    participant LLM as /llm Lambda
    participant DDB as DynamoDB tirea-rate-limits
    participant PG as Aurora (subscription state)
    participant CB as Circuit Breaker (Parameter Store)
    participant BR as Bedrock
    participant METER as Metering (DynamoDB tirea-usage)

    C->>APIGW: POST /api/llm/companion + Bearer token
    APIGW->>AUTH: validate session (cached 300s)
    AUTH-->>APIGW: ok + {user_id, device_id}
    APIGW->>LLM: invoke (user_id in context)

    Note over LLM: Gate 1 — Subscription tier
    LLM->>PG: SELECT tier FROM accounts WHERE user_id=?
    alt tier = free
        LLM-->>C: 402 Payment Required (with upgrade copy)
    end
    alt tier = past_due (>3 days)
        LLM-->>C: 402 Payment Required (with billing copy)
    end

    Note over LLM: Gate 2 — Per-user rate limit (DynamoDB)
    LLM->>DDB: UpdateItem ADD count :1 on bucket_key<br/>ConditionExpression: count < limit
    alt limit exceeded
        DDB-->>LLM: ConditionalCheckFailedException
        LLM-->>C: 429 Too Many Requests + Retry-After
    end

    Note over LLM: Gate 3 — Per-user 24h spend cap (DynamoDB)
    LLM->>DDB: GetItem tirea-usage daily_total for user_id
    alt $5/day or 200K tokens already used
        LLM-->>C: 429 Daily cap reached + reset_at
    end

    Note over LLM: Gate 4 — Org-wide circuit breaker
    LLM->>CB: GetParameter /tirea/prod/llm/enabled (cached 60s)
    alt circuit = OPEN
        LLM-->>C: 503 Service paused (with status link)
    end

    Note over LLM: All gates passed — invoke
    LLM->>BR: InvokeModel claude-sonnet-4-5
    BR-->>LLM: response {text, in_tokens, out_tokens}
    LLM->>METER: PutItem {user_id, ts, in_tokens, out_tokens, cost_cents}
    LLM-->>C: 200 reply
    Note over LLM: NEVER log request body or response body
```

### Layer 1 — Subscription tier gate (Aurora)

The cheapest gate: fail before any DynamoDB or Bedrock call.

- `accounts.subscription_tier` is read once per Lambda invocation (or pulled into the authorizer context to save a query — see below).
- **Optimization:** extend the Lambda authorizer to fetch tier alongside the session validation and stuff it into the IAM context. Adds one column to the DynamoDB session row (denormalize tier into sessions on subscription change); the authorizer no longer needs to hit Aurora. Saves ~5ms per request, more important as RDS Proxy connection count gets pressured.
- Tier transitions (free→companion, active→past_due, etc.) update both Aurora `accounts.subscription_tier` AND DynamoDB session rows in a single Stripe webhook handler. Eventual consistency is fine — worst case a recently-upgraded user gets one 402 then the next request works.

### Layer 2 — Per-user rate limit (DynamoDB token bucket)

Three rolling windows enforced simultaneously, all in `tirea-rate-limits`:

| Window | Free tier | Companion tier | Bucket key format |
|---|---|---|---|
| Per-minute | 0 (no AI access) | 20 req/min | `user:{user_id}:llm:companion:m:{YYYY-MM-DDTHH:MM}` |
| Per-hour | 0 | 200 req/hr | `user:{user_id}:llm:companion:h:{YYYY-MM-DDTHH}` |
| Per-day | 0 | 1000 req/day | `user:{user_id}:llm:companion:d:{YYYY-MM-DD}` |

Implementation — atomic conditional UpdateItem:

```typescript
// lambda/llm-companion.ts (rate limit check)
const now = new Date();
const buckets = [
  { key: `user:${userId}:llm:companion:m:${formatMinute(now)}`,  limit: 20,   ttl: 90 },
  { key: `user:${userId}:llm:companion:h:${formatHour(now)}`,    limit: 200,  ttl: 4000 },
  { key: `user:${userId}:llm:companion:d:${formatDay(now)}`,     limit: 1000, ttl: 90_000 },
];

for (const bucket of buckets) {
  try {
    await ddb.send(new UpdateItemCommand({
      TableName: process.env.RATE_LIMIT_TABLE_NAME,
      Key: { bucket_key: { S: bucket.key } },
      UpdateExpression:
        "ADD #count :one SET expires_at = if_not_exists(expires_at, :ttl)",
      ConditionExpression: "attribute_not_exists(#count) OR #count < :limit",
      ExpressionAttributeNames: { "#count": "count" },
      ExpressionAttributeValues: {
        ":one":   { N: "1" },
        ":limit": { N: bucket.limit.toString() },
        ":ttl":   { N: Math.floor(now.getTime() / 1000 + bucket.ttl).toString() },
      },
    }));
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      return jsonResponse(429, {
        error: "rate_limit_exceeded",
        scope: bucket.key.split(":")[3],  // "m" | "h" | "d"
        retry_after: secondsUntilNextWindow(bucket.key),
      });
    }
    throw err;
  }
}
```

Why this shape: atomic `ADD … with ConditionExpression` means no race condition between check and increment. The three windows are evaluated in order; first failure short-circuits. TTL attributes auto-clean expired buckets (DynamoDB handles deletion within ~48 hours; doesn't affect correctness since the key format incorporates the time window).

### Layer 3 — Per-user 24h spend cap

Rate limits cap request *count*; spend cap caps token *cost*. A user could send 1000 small requests today (under rate limit) or 1 enormous request that burns 1M tokens. The spend cap catches the latter.

- After each Bedrock call, write to `tirea-usage` with a daily aggregate key.
- Before each Bedrock call (Gate 3), read the daily aggregate. If > $5 / 200K tokens, return 429.
- The aggregate is updated with atomic ADD on input_tokens, output_tokens, cost_cents.

```typescript
// tirea-usage table (DynamoDB)
//   PK: user_date  e.g. "user:abc123:2026-05-26"
//   Attrs: input_tokens (N), output_tokens (N), cost_cents (N),
//          request_count (N), updated_at (N), expires_at (N, TTL=90d)
```

The 90-day TTL retains usage data long enough for monthly billing reconciliation and abuse investigation.

Cost-per-call estimate (Claude Sonnet 4.5 v1 us-west-2 pricing):

```
cost_cents = ceil(input_tokens * 0.0003 + output_tokens * 0.0015)
                  // $3/M input + $15/M output, in cents
```

A typical 2000-input-token / 200-output-token companion call costs ~0.9 cents. The $5/day per-user cap allows ~550 such calls — well above any legitimate usage pattern (a heavy journaler might do 20/day).

### Layer 4 — Org-wide circuit breaker

The last line of defense. If something has gone fundamentally wrong (data leak, viral abuse, billing nightmare unfolding in real time), we need a kill switch.

- SSM Parameter Store: `/tirea/prod/llm/enabled` = `"true"` or `"false"`.
- /llm Lambda reads this on each invocation, **cached 60 seconds in Lambda memory** (don't hit Parameter Store every call).
- Flipping to `"false"` makes every new /llm call return 503 within 60 seconds globally.
- Operators flip via console or CLI: `aws ssm put-parameter --name /tirea/prod/llm/enabled --value false --overwrite`.

The 60-second cache is the right trade-off: a CloudWatch alarm can flip the parameter automatically when daily spend exceeds budget, and the kill is effective within a minute. No need to redeploy Lambda.

### Cost attribution + unit economics

Every Bedrock call produces a usage record. Daily aggregation (via a scheduled Lambda or just on-the-fly query) gives:

- **Per-user monthly cost** — for unit economics dashboards. Confirms the $1.16/user marketing assumption.
- **P50/P95/P99 cost per user** — identifies long-tail heavy users who skew the average.
- **Cost per device** (via session metadata) — flags account-sharing patterns.
- **Hour-of-day distribution** — informs scheduled-capacity decisions later (Provisioned Throughput becomes cheaper above ~20K daily companion calls; revisit then).

Aggregation table (separate from usage; smaller, longer-retention):

```typescript
// tirea-usage-monthly table (DynamoDB)
//   PK: user_month  e.g. "user:abc123:2026-05"
//   Attrs: total_input_tokens, total_output_tokens, total_cost_cents,
//          request_count, p95_call_cost_cents
```

Populated by a daily EventBridge-scheduled Lambda that runs at 02:00 UTC, reads the previous day's `tirea-usage` rows, and adds them to the running monthly total. No analytics warehouse needed at v1 scale.

### Abuse detection signals

Five signals to monitor (all derivable from the metering pipeline plus session/audit data):

| Signal | Threshold | Response |
|---|---|---|
| **Single-user daily token consumption** | >100K tokens/day | CloudWatch alarm → ops alert; manual review |
| **New device pairings per user** | >3 in 7 days | CloudWatch metric filter on audit_log; review for account sharing |
| **Cross-region session activity** | Same user_id active sessions from countries >5000km apart within 1h | Session geolocation check at authorizer level; flag in audit_log (don't block — false positives common with VPNs) |
| **Cohort signup velocity** | >100 signups/hour from same /16 subnet | Suggests automated account creation; trip CAPTCHA on signup endpoint |
| **Bedrock latency anomaly** | P95 Bedrock response time >10s | Bedrock region issue, not abuse — surface in status page |

Implementation: each signal is a CloudWatch Logs Insights query scheduled hourly, output routed to SNS for the first three. No ML-driven anomaly detection in v1 — fixed thresholds are easier to reason about and adjust.

### CloudWatch alarms — concrete configuration

```typescript
// lib/observability-stack.ts (Bedrock-related alarms only shown here)

new cloudwatch.Alarm(this, "BedrockDailySpendHigh", {
  metric: new cloudwatch.MathExpression({
    expression: "FILL(spend, 0)",
    usingMetrics: { spend: bedrockUsageMetric },
    period: Duration.days(1),
  }),
  threshold: 50,                              // $50 = ~50× normal daily spend
  evaluationPeriods: 1,
  treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
  alarmDescription: "Daily Bedrock spend exceeded $50; investigate runaway usage",
});

new cloudwatch.Alarm(this, "BedrockDailySpendCritical", {
  // Same metric, higher threshold — TRIPS the SSM circuit breaker via SNS → Lambda
  threshold: 200,
  evaluationPeriods: 1,
  alarmAction: smsTopic,                      // Pages on-call
});

new cloudwatch.Alarm(this, "LlmLambda5xxHigh", {
  metric: llmLambda.metricErrors({ period: Duration.minutes(5) }),
  threshold: 5,                               // 5 errors in 5 min
  evaluationPeriods: 1,
});

new cloudwatch.Alarm(this, "Bedrock429Rate", {
  // High 429s from Bedrock = we're hitting account throttle; need quota increase
  metric: bedrockThrottleMetric,
  threshold: 10,
  evaluationPeriods: 1,
});

new cloudwatch.Alarm(this, "PerUserDailyTokenSpike", {
  // CloudWatch Logs metric filter on tirea-usage updates; alarm if any user exceeds threshold
  metric: perUserTokenMetric,
  threshold: 100_000,
  evaluationPeriods: 1,
  datapointsToAlarm: 1,
});
```

The Critical alarm wires to a Lambda that flips the circuit breaker — fully automated kill switch within 5 minutes of crossing $200/day spend.

### Bedrock account-level quotas

AWS Bedrock has per-account TPM (tokens per minute) and RPM (requests per minute) quotas, per-model. Default Claude Sonnet quotas (us-west-2) are usually sufficient for a v1 launch but worth checking:

- **Pre-launch:** request a quota increase to 200K TPM input / 50K TPM output for `anthropic.claude-sonnet-*` — gives headroom for the slow/moderate wave-based onboarding without throttle 429s.
- **Provisioned Throughput** is not needed until sustained >20K calls/day; pay-as-you-go is cheaper below that.
- Bedrock per-account throttle hitting is a Layer 0 protection we don't control — included in `Bedrock429Rate` alarm above.

### Free-tier degradation behavior

When a Companion subscription lapses (status `canceled` or `past_due > 3 days`):

1. Stripe webhook updates `accounts.subscription_tier = 'free'` in Postgres.
2. Stripe webhook updates `tier` denormalized field in all of the user's `tirea-sessions` DynamoDB rows.
3. Next `/llm` call returns 402 with copy: *"Your Companion subscription has ended. Your journal is still here, fully encrypted. Resubscribe to chat with Companion again."*
4. Existing journal entries remain readable — no decryption-key revocation. The encryption is the user's; the AI is the subscription.
5. UI surfaces the lapse via a banner; "Ask Companion" buttons become disabled but tooltip explains why.
6. No data is deleted, no features hidden — the privacy promise is the user's data is always theirs.

### Open Bedrock decisions

1. **Streaming responses.** `InvokeModelWithResponseStream` gives lower perceived latency but complicates rate-limit accounting (you only know final token count when stream ends). Recommend non-streaming for v1; revisit if companion replies feel slow.
2. **Model selection per tier.** Companion uses Sonnet 4.5; marketing reserves Opus for v2. Could expose a model selector to power users; defer.
3. **Prompt caching.** Claude API supports prompt caching to reduce input cost on repeated system prompts. The companion flow has a stable ~500-token system prompt — caching could cut input cost ~50% at the cost of a 1-hour cache key. Tag for follow-up implementation; not a blocker.
4. **Cross-region Bedrock failover.** Out of scope per the marketing-mandated v1 single-region. When done, requires Aurora + S3 cross-region replication too — full DR scope, not just Bedrock.

---

## CDK construct sketches

Five representative constructs to anchor conventions. Full implementation deferred to a follow-up session. All sketches assume `aws-cdk-lib@^2.140` and TypeScript `^5.4`.

### 1. KMS-encrypted bucket (used by both blobs and exports)

```typescript
// lib/constructs/kms-encrypted-bucket.ts
import { Construct } from "constructs";
import { RemovalPolicy, Duration } from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as kms from "aws-cdk-lib/aws-kms";

export interface KmsEncryptedBucketProps {
  bucketName: string;
  key: kms.IKey;
  versioned?: boolean;
  lifecycleDays?: number;        // auto-delete objects after N days
  transitionToIaDays?: number;   // move to S3 IA after N days
  removalPolicy?: RemovalPolicy; // default RETAIN
}

export class KmsEncryptedBucket extends Construct {
  readonly bucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: KmsEncryptedBucketProps) {
    super(scope, id);

    this.bucket = new s3.Bucket(this, "Bucket", {
      bucketName: props.bucketName,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: props.key,
      bucketKeyEnabled: true,                  // ~99% lower KMS cost
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: props.versioned ?? false,
      removalPolicy: props.removalPolicy ?? RemovalPolicy.RETAIN,
      lifecycleRules: props.lifecycleDays || props.transitionToIaDays
        ? [{
            expiration: props.lifecycleDays ? Duration.days(props.lifecycleDays) : undefined,
            transitions: props.transitionToIaDays ? [{
              storageClass: s3.StorageClass.INFREQUENT_ACCESS,
              transitionAfter: Duration.days(props.transitionToIaDays),
            }] : undefined,
          }]
        : undefined,
    });
  }
}
```

Why this construct: every bucket Tirea owns must be KMS-encrypted, TLS-only, public-blocked, and lifecycle-managed. Centralizing the defaults means no future bucket can accidentally be created without them.

### 2. Aurora Serverless v2 PostgreSQL cluster

```typescript
// lib/constructs/aurora-cluster.ts
import { Construct } from "constructs";
import { Duration, RemovalPolicy } from "aws-cdk-lib";
import * as rds from "aws-cdk-lib/aws-rds";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as kms from "aws-cdk-lib/aws-kms";

export interface TireaAuroraProps {
  vpc: ec2.IVpc;
  key: kms.IKey;
  envName: "dev" | "prod";
}

export class TireaAurora extends Construct {
  readonly cluster: rds.DatabaseCluster;

  constructor(scope: Construct, id: string, props: TireaAuroraProps) {
    super(scope, id);

    const minCapacity = props.envName === "prod" ? 0.5 : 0.5;
    const maxCapacity = props.envName === "prod" ? 4 : 1;

    this.cluster = new rds.DatabaseCluster(this, "Cluster", {
      engine: rds.DatabaseClusterEngine.auroraPostgres({
        version: rds.AuroraPostgresEngineVersion.VER_16_2,
      }),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      serverlessV2MinCapacity: minCapacity,
      serverlessV2MaxCapacity: maxCapacity,
      writer: rds.ClusterInstance.serverlessV2("Writer", {
        publiclyAccessible: false,
      }),
      defaultDatabaseName: "tirea",
      credentials: rds.Credentials.fromGeneratedSecret("tirea_app", {
        encryptionKey: props.key,
      }),
      storageEncryptionKey: props.key,
      backup: {
        retention: props.envName === "prod" ? Duration.days(30) : Duration.days(7),
        preferredWindow: "14:00-15:00",  // UTC, off-peak for ANZ users
      },
      cloudwatchLogsExports: ["postgresql"],
      deletionProtection: props.envName === "prod",
      removalPolicy: props.envName === "prod" ? RemovalPolicy.RETAIN : RemovalPolicy.SNAPSHOT,
    });
  }
}
```

Why this shape: serverless v2 min ACU of 0.5 is the floor (Aurora can't scale to zero); prod gets PITR + deletion protection; dev takes a snapshot on destroy as a cheap rollback insurance. The app role grants happen in AppStack, not here, so this construct can be reused for other databases later.

### 3. DynamoDB sessions table + authorizer

```typescript
// lib/constructs/sessions-table.ts
import { Construct } from "constructs";
import { RemovalPolicy } from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as kms from "aws-cdk-lib/aws-kms";

export interface SessionsTableProps {
  envName: "dev" | "prod";
  key: kms.IKey;
}

export class SessionsTable extends Construct {
  readonly table: dynamodb.Table;

  constructor(scope: Construct, id: string, props: SessionsTableProps) {
    super(scope, id);

    this.table = new dynamodb.Table(this, "Table", {
      tableName: `tirea-sessions-${props.envName}`,
      partitionKey: { name: "session_token", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
      encryptionKey: props.key,
      timeToLiveAttribute: "expires_at",
      pointInTimeRecovery: props.envName === "prod",
      removalPolicy: props.envName === "prod" ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    this.table.addGlobalSecondaryIndex({
      indexName: "user_id-index",
      partitionKey: { name: "user_id", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "created_at", type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });
  }
}
```

```typescript
// lib/constructs/api-with-authorizer.ts (excerpt)
import { Construct } from "constructs";
import { Duration } from "aws-cdk-lib";
import * as apigw from "aws-cdk-lib/aws-apigatewayv2";
import * as authz from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import * as integ from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as nodejs from "aws-cdk-lib/aws-lambda-nodejs";
import { SessionsTable } from "./sessions-table";

export interface TireaApiProps {
  sessionsTable: SessionsTable;
}

export class TireaApi extends Construct {
  readonly httpApi: apigw.HttpApi;
  readonly authorizer: authz.HttpLambdaAuthorizer;

  constructor(scope: Construct, id: string, props: TireaApiProps) {
    super(scope, id);

    const authFn = new nodejs.NodejsFunction(this, "AuthFn", {
      entry: "lambda/authorizer.ts",
      runtime: lambda.Runtime.NODEJS_20_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(5),
      environment: {
        SESSIONS_TABLE_NAME: props.sessionsTable.table.tableName,
      },
    });
    props.sessionsTable.table.grantReadWriteData(authFn);

    this.authorizer = new authz.HttpLambdaAuthorizer("Authorizer", authFn, {
      responseTypes: [authz.HttpLambdaResponseType.SIMPLE],
      identitySource: ["$request.header.Authorization"],
      resultsCacheTtl: Duration.seconds(300),
    });

    this.httpApi = new apigw.HttpApi(this, "HttpApi", {
      apiName: "tirea-api",
      corsPreflight: {
        allowOrigins: ["https://tirea.app", "https://dev.tirea.app"],
        allowMethods: [apigw.CorsHttpMethod.GET, apigw.CorsHttpMethod.POST, apigw.CorsHttpMethod.DELETE],
        allowHeaders: ["Authorization", "Content-Type"],
        maxAge: Duration.hours(1),
      },
    });
  }

  addRoute(path: string, method: apigw.HttpMethod, fn: lambda.IFunction, requireAuth = true) {
    this.httpApi.addRoutes({
      path,
      methods: [method],
      integration: new integ.HttpLambdaIntegration(`${path}-${method}`, fn),
      authorizer: requireAuth ? this.authorizer : undefined,
    });
  }
}
```

Why this shape: a single shared authorizer for all `/api/*` routes makes session policy uniform; `addRoute` keeps the per-feature Lambda wiring small. Auth routes themselves (`/auth/register`, `/auth/login/challenge`, `/auth/login/verify`, `/auth/recover/*`) opt out of the authorizer via `requireAuth=false`.

### 4. Bedrock-invoking `/llm` Lambda

```typescript
// lib/constructs/llm-route.ts
import { Construct } from "constructs";
import { Duration } from "aws-cdk-lib";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as nodejs from "aws-cdk-lib/aws-lambda-nodejs";
import * as iam from "aws-cdk-lib/aws-iam";
import * as apigw from "aws-cdk-lib/aws-apigatewayv2";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import { Stack } from "aws-cdk-lib";

export interface LlmRouteProps {
  api: { addRoute: (p: string, m: apigw.HttpMethod, f: lambda.IFunction) => void };
  rateLimitTable: dynamodb.ITable;
  envName: "dev" | "prod";
}

export class LlmRoute extends Construct {
  constructor(scope: Construct, id: string, props: LlmRouteProps) {
    super(scope, id);

    const fn = new nodejs.NodejsFunction(this, "Fn", {
      entry: "lambda/llm-companion.ts",
      runtime: lambda.Runtime.NODEJS_20_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 1024,
      timeout: Duration.seconds(30),                  // Bedrock streaming up to 30s
      environment: {
        BEDROCK_MODEL_ID: "anthropic.claude-sonnet-4-5-20250929-v1:0",
        RATE_LIMIT_TABLE_NAME: props.rateLimitTable.tableName,
        LOG_BODY: "false",                            // hard guard against plaintext logging
      },
      bundling: {
        externalModules: ["@aws-sdk/*"],              // provided by runtime
        minify: true,
      },
    });

    fn.addToRolePolicy(new iam.PolicyStatement({
      actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      resources: [
        `arn:aws:bedrock:${Stack.of(this).region}::foundation-model/anthropic.claude-sonnet-*`,
      ],
    }));
    props.rateLimitTable.grantReadWriteData(fn);

    props.api.addRoute("/llm/companion", apigw.HttpMethod.POST, fn);
  }
}
```

Why this shape: the IAM action is scoped to the specific Claude Sonnet model family, not `bedrock:*`. The `LOG_BODY=false` env var is read by the Lambda's logger to short-circuit any accidental body logging — defense in depth alongside code review.

### 5. Hocuspocus Fargate service

```typescript
// lib/constructs/hocuspocus-service.ts
import { Construct } from "constructs";
import { Duration } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as ecr_assets from "aws-cdk-lib/aws-ecr-assets";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as rds from "aws-cdk-lib/aws-rds";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";

export interface HocuspocusServiceProps {
  vpc: ec2.IVpc;
  cluster: ecs.ICluster;
  alb: elbv2.IApplicationLoadBalancer;
  blobsBucket: s3.IBucket;
  database: rds.IDatabaseCluster;
  sessionsTable: dynamodb.ITable;
  envName: "dev" | "prod";
}

export class HocuspocusService extends Construct {
  readonly service: ecs.FargateService;

  constructor(scope: Construct, id: string, props: HocuspocusServiceProps) {
    super(scope, id);

    const taskDef = new ecs.FargateTaskDefinition(this, "Task", {
      cpu: 512,
      memoryLimitMiB: 1024,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.ARM64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });

    const image = new ecr_assets.DockerImageAsset(this, "Image", {
      directory: "../server",                          // existing Dockerfile in /server
      platform: ecr_assets.Platform.LINUX_ARM64,
    });

    taskDef.addContainer("App", {
      image: ecs.ContainerImage.fromDockerImageAsset(image),
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: "hocuspocus",
        logRetention: 30,
      }),
      portMappings: [{ containerPort: 1234 }],
      environment: {
        BLOBS_BUCKET: props.blobsBucket.bucketName,
        SESSIONS_TABLE_NAME: props.sessionsTable.tableName,
        NODE_ENV: "production",
      },
      secrets: {
        DATABASE_URL: ecs.Secret.fromSecretsManager(props.database.secret!, "url"),
      },
      healthCheck: {
        command: ["CMD-SHELL", "curl -f http://localhost:1234/health || exit 1"],
        interval: Duration.seconds(15),
        retries: 3,
        startPeriod: Duration.seconds(30),
      },
    });

    props.blobsBucket.grantReadWrite(taskDef.taskRole);
    props.sessionsTable.grantReadData(taskDef.taskRole);

    this.service = new ecs.FargateService(this, "Service", {
      cluster: props.cluster,
      taskDefinition: taskDef,
      desiredCount: props.envName === "prod" ? 2 : 1,
      assignPublicIp: false,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      capacityProviderStrategies: [
        { capacityProvider: "FARGATE",       weight: 1, base: 1 },
        { capacityProvider: "FARGATE_SPOT",  weight: 3 },        // 70% spot for cost
      ],
      circuitBreaker: { rollback: true },
      enableExecuteCommand: props.envName === "dev",
    });

    // ALB listener + sticky target group
    const tg = new elbv2.ApplicationTargetGroup(this, "Tg", {
      vpc: props.vpc,
      port: 1234,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targetType: elbv2.TargetType.IP,
      targets: [this.service],
      healthCheck: { path: "/health", interval: Duration.seconds(15) },
      stickinessCookieDuration: Duration.hours(8),    // sticky WSS
    });

    const listener = props.alb.addListener("Wss", {
      port: 443,
      protocol: elbv2.ApplicationProtocol.HTTPS,
      certificates: [],                                // attached via EdgeStack/cert wire
      defaultTargetGroups: [tg],
    });

    this.service.autoScaleTaskCount({
      minCapacity: props.envName === "prod" ? 2 : 1,
      maxCapacity: props.envName === "prod" ? 10 : 2,
    }).scaleOnCpuUtilization("Cpu", {
      targetUtilizationPercent: 60,
      scaleInCooldown: Duration.minutes(5),
      scaleOutCooldown: Duration.seconds(60),
    });
  }
}
```

Why this shape: Graviton ARM64 + Fargate Spot mix is the cost-optimized default; sticky target group cookies preserve WSS connections during scale events; circuit breaker auto-rolls back failed deploys. Connection-count-based autoscaling is the right scaling metric long-term but requires a custom CloudWatch metric — defer to a follow-up; CPU is the v1 trigger.

---

## Cost projection (us-west-2, dev + prod combined)

At idle (0 active users, dev+prod both deployed):
- Aurora SLS v2 (2 clusters × 0.5 ACU min) ≈ $90/mo
- NAT GW (3 total: 1 dev + 2 prod) ≈ $100/mo
- ALB (2) ≈ $35/mo
- Fargate (1 prod task minimum; dev scales to 0 via ECS Schedule) ≈ $15/mo
- CloudFront + S3 + Route 53 ≈ $10/mo
- Misc (CloudWatch, Secrets Manager, DynamoDB) ≈ $20/mo
- **Subtotal: ~$270/mo idle**

At 12K paid users (prod only attributed):
- Bedrock: ~$14,000/mo (dominant)
- Aurora SLS v2 burst to 2–4 ACU avg ≈ $200/mo
- Fargate 2–3 tasks ≈ $90/mo
- Lambda + APIGW ≈ $80/mo
- S3 (encrypted blobs ~500GB) + CloudFront egress ≈ $80/mo
- DynamoDB on-demand ≈ $15/mo
- WAF ≈ $25/mo
- SES (12K × ~3 emails/mo) ≈ $5/mo
- **Subtotal: ~$500/mo infra + $14K/mo Bedrock**

Infrastructure is **~3.5% of variable cost at scale**. Optimize for reliability and developer velocity, not raw infra dollars.

---

## Critical files to be created

The repo currently has no `infra/` directory. The plan creates one with this layout:

```
infra/
  package.json                  # CDK deps: aws-cdk-lib, constructs, esbuild
  cdk.json                      # CDK app entrypoint
  tsconfig.json
  bin/
    tirea.ts                    # App entry; reads env from context
  lib/
    network-stack.ts            # VPC, subnets, endpoints, SGs
    data-stack.ts               # Aurora, S3, DynamoDB, KMS, Secrets
    app-stack.ts                # Fargate + Lambdas + APIGW + ALB
    edge-stack.ts               # CloudFront + ACM + WAF (us-east-1)
    jobs-stack.ts               # EventBridge Scheduler + Lambdas
    observability-stack.ts      # Alarms, dashboards, SNS
    constructs/
      hocuspocus-service.ts     # Reusable Fargate service construct
      lambda-api-route.ts       # Reusable Lambda + APIGW route construct
      kms-encrypted-bucket.ts   # S3 + KMS + secure defaults
  config/
    dev.ts                      # Environment props for dev
    prod.ts                     # Environment props for prod
  test/
    snapshot.test.ts            # CDK assertion snapshots
```

Follow these conventions in the constructs:

- Every construct extends `Construct` with a typed `props` interface. Environment-specific values (sizes, removal policies, domain names) come through props — never `process.env` inside a construct.
- Stateful resources (Aurora, S3 blobs, KMS, log groups for audit) use `RemovalPolicy.RETAIN`. Stateless resources use `RemovalPolicy.DESTROY` so dev environments can be torn down cleanly.
- Cross-stack values pass via SSM parameters at well-known paths (`/tirea/<env>/<stack>/<name>`), not CFN exports.
- Every resource tagged with `Project=Tirea`, `Environment=<env>`, `Owner=ngahine@kiwadigital.com`.

Reuse from the existing codebase:
- The Hocuspocus Docker image build is already produced by the `server/` package — Fargate task definition just references it (ECR repo created in AppStack).
- The Drizzle migrations in `server/db/migrations/` run as a one-shot Fargate task triggered after the Aurora cluster is healthy (CDK custom resource or manual `cdk deploy` post-step).

---

## Implementation phases

1. **Phase 1 — Network + Data foundation (1–2 days):** NetworkStack and DataStack for both envs. Verify Aurora reachable, S3 buckets configured, KMS CMK created.
2. **Phase 2 — Compute (2–3 days):** AppStack — Lambda functions wired to existing Hono routes, APIGW HTTP API, Fargate cluster + Hocuspocus service behind ALB. Verify a journal entry round-trips.
3. **Phase 3 — Edge (1 day):** EdgeStack in us-east-1. CloudFront pointing at APIGW + ALB + S3 static. Domain + cert.
4. **Phase 4 — Jobs + observability (1–2 days):** JobsStack with trial-reminder emails. ObservabilityStack with alarms. SES production access requested.
5. **Phase 5 — Cutover (0.5 day):** DNS flip. Fly.io kept warm for 30 days as rollback.

---

## Verification

End-to-end checks once deployed (in order):

1. `cdk synth` succeeds for both `dev` and `prod` contexts with no diff against snapshot tests.
2. `cdk deploy --all -c env=dev` brings up the dev environment from scratch in <30 min.
3. Hit `https://dev.tirea.app/api/health` — expect `{ok: true}` from the Lambda.
4. Open `https://dev.tirea.app`, create an account with a passkey, write an entry. Confirm S3 has an encrypted blob; confirm Aurora has only metadata (no plaintext columns containing entry text).
5. Tap "Ask Companion" — confirm Bedrock invocation in CloudTrail; confirm `/llm` Lambda CloudWatch logs contain `user_id` + token counts but NO entry content.
6. Open the app on a second device — pair via QR code — confirm sync arrives via Hocuspocus WSS through the ALB.
7. Trigger the trial-reminder Lambda manually (`aws lambda invoke`) — confirm SES sends the email.
8. Force a 5xx in `/llm` (set bad model ID) — confirm CloudWatch alarm fires SNS within 5 min.
9. Run `cdk destroy` on dev — confirm stateful resources (Aurora, blob bucket, KMS) are RETAINed and stateless resources are removed cleanly.

---

## Weekly distillation — privacy-preserving design

The marketing brief describes a **Sunday-evening AI distillation** that scans the week's entries and proposes 0–3 notebook bullets the user can save to their `/remember` notebook. As originally written, this implies the server reads entries — a direct violation of the E2E promise. This section resolves that contradiction by moving the work to the client.

### Recommended design — client-side scheduled distillation

```mermaid
sequenceDiagram
    autonumber
    participant SW as PWA ServiceWorker
    participant LS as Local Store (IndexedDB)
    participant C as Client App (when foregrounded)
    participant API as /api/llm/distill (Lambda)
    participant BR as Bedrock

    Note over SW: Browser-scheduled "periodic sync" fires Sunday 18:00 local time
    SW->>SW: Check periodic-sync registration (granted at install)
    SW->>C: Wake app in background (limited compute window)
    C->>LS: Read past 7 days' entries (decrypted with MK in-memory)
    C->>LS: Read user's voice inference string + last week's distillation
    C->>C: Build prompt (system + week entries + voice string)
    C->>API: POST /api/llm/distill {plaintext prompt}
    API->>BR: InvokeModel claude-sonnet-4-5
    BR-->>API: 0-3 candidate bullets
    API-->>C: response (rate-limited like /companion)
    C->>C: Encrypt bullets with user's MK
    C->>LS: Stage candidates as "pending distillation"
    C->>SW: Schedule local notification "Your weekly distillation is ready" (in-app only, no push)
    Note over C: Next time user opens app, they see the 3 candidates inline.<br/>Approve → moves to /remember notebook (CRDT update via Hocuspocus).<br/>Dismiss → discarded; no record kept.
```

**Why this preserves E2E:** plaintext prompt assembly happens in the client. Bedrock sees plaintext briefly in-flight (same as `/companion`), but no server-side scheduled job ever has plaintext. The server doesn't even know *when* a user's distillation runs — that's a client-local schedule.

### Web Periodic Background Sync — feasibility check

The Web Periodic Background Sync API gives the client a way to wake itself on a schedule even when the app isn't open. Reality check:

| Browser | Support | Notes |
|---|---|---|
| Chrome (desktop + Android) | ✅ Stable | Requires PWA installed + browser engagement score > 0 |
| Edge | ✅ Stable | Same as Chrome |
| Safari (macOS + iOS) | ❌ Not supported | iOS Safari has no background scheduling — Apple's privacy choice |
| Firefox | ❌ Not supported | No plan to implement |

So Periodic Sync works for ~60–70% of users. For the rest, the distillation runs **when they next open the app on a Sunday or later** — the client-app sync logic checks "has a week passed since last distillation? If yes, run one now."

Effective UX: a Mac user who only opens the app on Tuesday morning gets their weekly distillation Tuesday morning, not Sunday. Marginally worse than Chrome's nice Sunday-evening notification, but no worse than email reminders that arrive whenever the user happens to check email.

### Server-side alternative (NOT recommended)

For completeness, the server-side flow would require:

1. Per-session short-lived **distillation key** stored on server (15-min TTL), generated by client and uploaded.
2. Server uses key to decrypt the week's blobs into a Fargate task.
3. Task calls Bedrock, gets bullets, encrypts result with the same short-lived key.
4. Client retrieves encrypted result, re-encrypts with permanent MK.

This requires the server to hold a decryption key for any user's content for up to 15 minutes — **breaks the "we can't read what you write" promise**. Even with key destruction guarantees, the audit narrative is no longer simple. Reject this approach.

### Distillation rate limit + cost impact

- Same per-user rate limit table as `/companion`, separate bucket key (`user:{id}:llm:distill:w:{ISO week}`).
- 1 distillation per ISO week per user — hard cap. ConditionExpression prevents accidental double-runs.
- Token budget: ~3K input (week of entries + system prompt) + 500 output = ~$0.012/distillation/user. At 12K Companion users, ~$144/week ≈ $625/mo distillation cost, on top of `/companion` Bedrock spend.

### Open distillation decisions

1. **Should distillation work for the iOS Safari cohort?** Either accept "best-effort on-foreground" (recommended; marketing says no push notifications anyway) or build a native iOS shell. Native shell is out of scope for v1.
2. **What if the user has fewer than 3 entries in a week?** Skip — don't call Bedrock if `entry_count < 3`. Surface "Add a few entries this week to get a distillation."
3. **Should past distillations be summarized into future ones?** Marketing implies yes (the "voice inference" string). Defer the design — the voice string is the simpler v1 mechanism.

**Impact summary:**
- *Privacy:* preserved — server never sees plaintext at rest, only transits Bedrock briefly.
- *Cost:* +$625/mo at 12K users (~5% of Bedrock spend); acceptable for the feature value.
- *Security:* fewer attack surfaces than server-side (no scheduled job with decryption key).
- *Scalability:* trivially scalable — work is per-user on each user's device, no central bottleneck.

---

## CI/CD pipeline + deploy safety

The CDK stacks need to be deployable safely by a small team without long-lived AWS access keys, with PR-level visibility into infrastructure changes, automatic dev deploys, and a manual approval gate for production.

### Pipeline overview

```mermaid
flowchart LR
    subgraph Dev[Developer machine]
        DEV[Local CDK synth + tests]
    end
    DEV --> PR[GitHub PR]
    subgraph CI[GitHub Actions]
        PRJOB[PR check: cdk synth + diff + cdk-nag + tests]
        MAIN[Merge to main → deploy dev]
        APPROVE[Manual approval gate]
        PROD[Deploy prod]
    end
    PR --> PRJOB
    PRJOB -.PR comment with diff.-> PR
    PR --> |merge| MAIN
    MAIN --> APPROVE
    APPROVE --> PROD

    subgraph AWS[AWS]
        OIDC[GitHub OIDC provider]
        DEVACC[Dev account / role]
        PRODACC[Prod account / role]
    end
    PRJOB -.AssumeRoleWithWebIdentity.-> OIDC
    MAIN -.AssumeRoleWithWebIdentity.-> OIDC
    PROD -.AssumeRoleWithWebIdentity.-> OIDC
    OIDC --> DEVACC
    OIDC --> PRODACC
```

### Account topology

**Recommend two AWS accounts** (one billing org, two members): `tirea-dev` and `tirea-prod`. Reasons:

- **Blast radius isolation.** A bad IAM policy in dev cannot grant access to prod resources. An accidentally-destroyed dev stack doesn't risk prod.
- **Quota isolation.** Dev experimentation doesn't eat into prod's Bedrock TPM quota.
- **Compliance simplicity.** SOC 2 audit scope = prod account only; dev can be audited lightly.
- **Cost attribution.** Billing is per-account, so dev vs prod cost is immediately visible without tag gymnastics.

A single account with two environments is acceptable for the very-earliest stage if AWS Organizations setup feels like premature optimization. Document the migration path: "if cost/quota/incident pressure makes us want isolation, here's how we split." Recommend going two-account from day 1 — it's free (no AWS Organizations cost beyond what you'd pay anyway) and avoids the painful migration later.

### OIDC federation — no long-lived AWS keys

GitHub Actions assumes an AWS role via OIDC. No `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` ever stored as GitHub secrets.

```typescript
// lib/constructs/github-oidc-role.ts
import { Construct } from "constructs";
import * as iam from "aws-cdk-lib/aws-iam";

export interface GitHubDeployerRoleProps {
  githubOrg: string;            // "kiwadigital"
  githubRepo: string;           // "solaris"
  allowedBranches: string[];    // ["main"] for dev role; ["main"] + approval for prod
  envName: "dev" | "prod";
}

export class GitHubDeployerRole extends Construct {
  readonly role: iam.Role;

  constructor(scope: Construct, id: string, props: GitHubDeployerRoleProps) {
    super(scope, id);

    const provider = iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
      this, "Provider",
      `arn:aws:iam::${process.env.CDK_DEFAULT_ACCOUNT}:oidc-provider/token.actions.githubusercontent.com`,
    );

    const subjectClaims = props.allowedBranches.map(
      b => `repo:${props.githubOrg}/${props.githubRepo}:ref:refs/heads/${b}`,
    );

    this.role = new iam.Role(this, "Role", {
      roleName: `tirea-gha-deployer-${props.envName}`,
      assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, {
        StringEquals: {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        },
        StringLike: {
          "token.actions.githubusercontent.com:sub": subjectClaims,
        },
      }),
      maxSessionDuration: Duration.hours(1),
    });

    // Permissions: full CDK deploy scope on tagged resources only
    this.role.addToPolicy(new iam.PolicyStatement({
      actions: ["sts:AssumeRole"],
      resources: [`arn:aws:iam::${props.envName === "prod" ? "PROD_ACCT" : "DEV_ACCT"}:role/cdk-*`],
    }));
    // CDK bootstrap roles handle the rest
  }
}
```

CDK Bootstrap creates the deployment roles (`cdk-hnb659fds-*`) inside each account. The OIDC role only needs `sts:AssumeRole` into those bootstrap roles, which is the standard CDK least-privilege pattern.

### GitHub Actions workflows

**`.github/workflows/cdk-pr.yml`** — runs on every PR:

```yaml
name: CDK PR Validation
on:
  pull_request:
    paths: ["infra/**", ".github/workflows/cdk-*.yml"]
permissions:
  id-token: write           # for OIDC
  contents: read
  pull-requests: write      # for diff comment
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
        working-directory: infra
      - run: pnpm test            # snapshot + unit tests
        working-directory: infra
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::DEV_ACCT:role/tirea-gha-deployer-dev
          aws-region: us-west-2
      - run: pnpm cdk synth -c env=dev
        working-directory: infra
      - run: pnpm cdk diff -c env=dev > diff.txt 2>&1 || true
        working-directory: infra
      - uses: marocchino/sticky-pull-request-comment@v2
        with:
          path: infra/diff.txt
```

**`.github/workflows/cdk-deploy-dev.yml`** — runs on merge to `main`:

```yaml
name: CDK Dev Deploy
on:
  push:
    branches: [main]
    paths: ["infra/**", "server/**", "src/**"]
permissions:
  id-token: write
  contents: read
concurrency:
  group: cdk-deploy-dev      # serialize deploys
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: dev
    steps:
      - uses: actions/checkout@v4
      - # ... node/pnpm setup
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::DEV_ACCT:role/tirea-gha-deployer-dev
      - run: pnpm cdk deploy --all -c env=dev --require-approval never
        working-directory: infra
```

**`.github/workflows/cdk-deploy-prod.yml`** — runs on Git tag matching `v*.*.*`, requires environment approval:

```yaml
name: CDK Prod Deploy
on:
  push:
    tags: ["v*.*.*"]
permissions:
  id-token: write
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: prod          # GitHub Environment with required reviewer
    steps:
      - uses: actions/checkout@v4
      - # ... node/pnpm setup
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::PROD_ACCT:role/tirea-gha-deployer-prod
      - run: pnpm cdk diff --all -c env=prod
        working-directory: infra
      - run: pnpm cdk deploy --all -c env=prod --require-approval broadening
        working-directory: infra
```

The GitHub Environment named `prod` is configured with **required reviewers** = at least one team member. The deploy halts at the approval gate; the diff is visible in the workflow log; the reviewer clicks approve.

`--require-approval broadening` makes CDK pause for human approval on any IAM change or security-group ingress widening even after the GitHub gate — defense in depth against the OIDC role being misused.

### Fargate blue/green deploy safety

The HocuspocusService uses ECS rolling deploys with a circuit breaker (configured in the construct sketch earlier). Behavior:

- New task definition starts; ALB target group health-checks `/health`.
- Old tasks drain over the connection-drain interval (8 hours sticky cookie duration is the upper bound).
- If new task fails health check 3× in 5 min, deploy is automatically rolled back.
- ECS keeps the old task definition reachable until the new one is fully healthy.

For WSS specifically: the 8-hour drain is long. Strategy options:
- **Default (recommended for v1):** accept the long drain; clients reconnect to new tasks via sticky cookie eventually.
- **Faster cut-over:** Issue a Hocuspocus-level "please reconnect" message that the client honors with a quick disconnect/reconnect dance. Implement only if deploy frequency or hot-fix urgency demands it.

### Drift detection

CDK doesn't natively detect manual changes (someone clicks-and-changes in console). Mitigation:

- **CloudFormation Drift Detection** runs weekly via a scheduled GitHub Actions job (`aws cloudformation detect-stack-drift` for each stack) and posts results to a Slack/email channel.
- **Console actions should be impossible** in prod — IAM denies most write actions to non-CI principals. Operators with break-glass roles are audited via CloudTrail.

### Rollback runbook (one-pager, lives in /docs/runbooks/cdk-rollback.md when written)

1. **Identify** the failing change — `aws cloudformation describe-stack-events --stack-name <stack>` shows the failure.
2. **Decide** roll-forward vs roll-back. Roll-forward is preferred — write the fix and redeploy. Roll-back via `cdk deploy` of the previous tag is acceptable for non-data-modifying changes.
3. **Data migrations** are special — see migration rollback section above. A failed migration leaves Aurora in a half-state; PITR is the nuclear option.
4. **Communicate** — post incident summary to internal Slack within 30 minutes; user-facing status page if user-impacting >5 min.

**Impact summary:**
- *Cost:* near-zero — GitHub Actions free tier covers most runs; OIDC has no cost.
- *Privacy:* unaffected (deploy pipeline doesn't touch user data).
- *Security:* materially improved — no long-lived AWS keys, prod gate, drift detection, IAM-bounded blast radius.
- *Scalability:* enables safe scaling of deploy frequency without operational burden.

---

## Stripe + subscription lifecycle

Tirea's billing is straightforward by design: **flat-rate Companion tier** at $7/mo or $60/yr, with a 3-month free trial (no credit card required at signup), and a permanent $5/mo founder-cohort plan for early supporters. Stripe handles the heavy lifting; this section specifies how AWS mirrors the state.

### Trial model — no CC at signup

The 3-month trial without a credit card is unusual (most SaaS forces CC at signup). Implications:

- **No Stripe Customer or Subscription is created at signup.** The user just gets `subscription_tier='free'` + `trial_ends_at=signup+90d` in `accounts`.
- **At trial-end day 75:** Send email 1 — "Two weeks left. Want to keep Companion?"
- **At trial-end day 88:** Send email 2 — "Two days left. Add payment to keep Companion."
- **At trial-end day 90:** Atomically set `subscription_tier='free'`, `trial_ends_at=null`. AI access disabled until they subscribe.

No CC at signup means no involuntary churn (failed cards at trial-end) and a softer landing on the free tier. The trade-off is **higher CAC efficiency required** since trial-to-paid conversion will be lower without the commitment device of a credit card on file.

### State machine

```mermaid
stateDiagram-v2
    [*] --> free_trial: signup (90d countdown)
    free_trial --> companion_active: user subscribes (Stripe checkout)
    free_trial --> free: trial_ends_at reached without subscribing
    free --> companion_active: subscribes later
    companion_active --> past_due: Stripe payment_failed
    past_due --> companion_active: payment recovers (Stripe dunning)
    past_due --> free: dunning exhausted (Stripe customer.subscription.deleted)
    companion_active --> canceled_pending: user cancels (cancel_at_period_end=true)
    canceled_pending --> companion_active: user un-cancels
    canceled_pending --> free: period_end reached
    canceled_pending --> free: immediate cancel chosen
    free --> deleted: account deletion requested
    companion_active --> deleted: account deletion requested
```

States map 1:1 to Postgres `subscriptions.status` enum: `trialing`, `active`, `past_due`, `canceled`, `incomplete`. The `free` UI-state is derived from `accounts.subscription_tier='free'` + no active subscription row.

### Stripe webhook endpoint

A single Lambda (`/api/stripe/webhook`) handles every webhook event. Critical properties:

1. **Signature verification** using `Stripe-Signature` header + signing secret from Secrets Manager. Reject before any work if signature invalid.
2. **Idempotency** via `stripe.events.id` deduplication. Store event IDs in DynamoDB (`tirea-stripe-events`, PK = event_id, TTL 7 days). Skip if seen.
3. **Atomic Postgres update** — webhook handler updates both `subscriptions` row and `accounts.subscription_tier` in a single transaction.
4. **Audit log entry** for every state change.
5. **Eventual consistency to DynamoDB** — denormalized `tier` in `tirea-sessions` rows updated async via SQS fan-out (so a slow session update doesn't fail the webhook).

```typescript
// lambda/stripe-webhook.ts (sketch)
export const handler: APIGatewayProxyHandler = async (event) => {
  const sig = event.headers["stripe-signature"];
  let stripeEvent: Stripe.Event;
  try {
    stripeEvent = stripe.webhooks.constructEvent(
      event.body!, sig!, await loadSigningSecret(),
    );
  } catch (e) {
    return { statusCode: 400, body: "invalid signature" };
  }

  // Idempotency check
  const seen = await ddb.send(new GetItemCommand({
    TableName: STRIPE_EVENTS_TABLE,
    Key: { event_id: { S: stripeEvent.id } },
  }));
  if (seen.Item) return { statusCode: 200, body: "already processed" };

  // Dispatch by event type
  switch (stripeEvent.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
      await handleSubscriptionChange(stripeEvent.data.object as Stripe.Subscription);
      break;
    case "customer.subscription.deleted":
      await handleSubscriptionDeleted(stripeEvent.data.object as Stripe.Subscription);
      break;
    case "invoice.payment_failed":
      await handlePaymentFailed(stripeEvent.data.object as Stripe.Invoice);
      break;
    case "invoice.payment_succeeded":
      // primarily for receipts; subscription state handled by subscription.updated
      break;
    // ignore others
  }

  // Mark event processed (after success)
  await ddb.send(new PutItemCommand({
    TableName: STRIPE_EVENTS_TABLE,
    Item: { event_id: { S: stripeEvent.id }, expires_at: { N: ttl(7) } },
  }));

  return { statusCode: 200, body: "ok" };
};
```

### Trial-end reminder Lambdas (JobsStack)

Two scheduled Lambdas, both fired by EventBridge Scheduler:

- **Daily 14:00 UTC:** `trial-reminder-day-75.handler` — queries Postgres for users with `trial_started_at < now - 75d AND trial_started_at >= now - 75d - 1d AND email IS NOT NULL`, sends day-75 email via SES.
- **Daily 14:00 UTC:** `trial-reminder-day-88.handler` — same pattern, day-88 window.
- **Daily 14:00 UTC:** `trial-end-finalizer.handler` — finds users with `trial_ends_at < now` and `subscription_tier='free_trial'`, atomically flips to `subscription_tier='free'`.

All three are idempotent — re-running the same day is a no-op because the query bounds the candidate set tightly.

### Founder cohort handling

The founder cohort gets a permanent $5/mo plan (vs $7/mo retail). Two implementations:

1. **Stripe Coupon** with forever discount applied to the founder cohort. Simpler — Stripe applies the discount, you charge $7 and Stripe nets $5. Founder status persists with the coupon.
2. **Separate Stripe Price** for the founder plan. Cleaner separation — `accounts.founder_cohort=true` users see the $5 price at checkout; everyone else sees $7.

Recommend **#2** — the Stripe Price ID is explicit, and the `founder_cohort` boolean in `subscriptions` makes the data model self-documenting. Coupons can be revoked accidentally in Stripe console; a dedicated Price can't.

### Free-tier degradation when Companion lapses

Already covered in the Bedrock section but worth recapping the data flow:

1. Stripe webhook fires `customer.subscription.deleted` after dunning exhausts.
2. Lambda updates Postgres: `subscriptions.status='canceled'`, `accounts.subscription_tier='free'`.
3. Lambda enqueues SQS message to `tier-update-fanout`.
4. Fan-out Lambda updates every `tirea-sessions` row for that user_id with `tier='free'`.
5. Future `/llm` calls return 402 within authorizer cache window (≤ 5 minutes).
6. User's journal entries remain encrypted with their MK; no data deleted.

### Account deletion vs subscription cancellation

These are different operations:

- **Cancel subscription:** stops billing; user reverts to free tier; data preserved.
- **Delete account:** Stripe subscription canceled if any; Postgres `accounts.deleted_at` set; soft-delete window 30 days; after 30 days, hard delete: cascade Postgres rows + delete all S3 blobs under `users/{user_id}/` + delete DynamoDB session rows.

GDPR-style "right to be forgotten" is satisfied by hard delete. The 30-day soft window is a UX cushion — the user can change their mind. Communicate this clearly at deletion time.

### Open Stripe decisions

1. **Tax handling.** Stripe Tax adds 0.5% on top of payments but handles VAT/GST collection automatically. Recommend enabling Stripe Tax — manual jurisdiction handling is a tarpit.
2. **Annual prepay billing.** $60/yr = $5/mo equivalent (15% discount vs monthly). Worth offering at checkout — improves cash flow + reduces churn risk.
3. **Refund policy.** Marketing brief doesn't specify. Recommend: prorated refund for annual subscriptions canceled within 30 days; no refunds for monthly (just cancel for next period).
4. **Payment methods.** Stripe Checkout supports cards + Apple Pay + Google Pay + Link out of the box. Recommend enabling all; SEPA + Bacs + Ideal can come later for European users.

**Impact summary:**
- *Cost:* Stripe fees ~2.9% + 30¢ per transaction. Stripe Tax +0.5%. At 12K Companion users × $7/mo, Stripe fees ≈ $2,500/mo + tax compute ≈ $420/mo.
- *Privacy:* Stripe sees payment info only — no journal data. Email shared with Stripe for receipts (acceptable).
- *Security:* webhook signature verification + idempotency + Secrets Manager-stored signing secret; no PAN ever touches Tirea infrastructure.
- *Scalability:* Stripe is the bottleneck-free path; Tirea's webhook Lambda scales with APIGW.

---

## ObservabilityStack — concrete configuration

The ObservabilityStack consolidates everything operations needs to see. Three layers: **metrics + alarms** (proactive), **logs + traces** (reactive forensics), **dashboards** (situational awareness).

### Critical alarms (the must-fires)

Eight alarms that should exist before launch. Each has a clear remediation path.

| Alarm | Metric | Threshold | Period | Action | Why |
|---|---|---|---|---|---|
| BedrockDailySpendHigh | AWS/Bedrock InvocationLatency × token cost | $50/day | 1d | SNS → ops | Cost protection (60× normal) |
| BedrockDailySpendCritical | Same | $200/day | 1d | SNS → ops + auto-flip SSM circuit breaker | Hard kill switch |
| BedrockPerUserTokenSpike | tirea-usage write metric | >100K tokens/user/day | 1h | SNS → ops | Abuse investigation |
| FargateUnhealthyTasks | ECS RunningTaskCount < DesiredCount | > 2 min sustained | 1m | SNS → ops + page | Sync server down |
| ApiGw5xxRate | APIGW 5XXError | > 1% over 5 min | 5m | SNS → ops | API broken |
| AuroraCpuHigh | RDS CPUUtilization | > 80% sustained | 15m | SNS → ops | Need capacity bump |
| SesBounceRate | SES Bounce | > 5% | 1h | SNS → ops + pause sends | Deliverability protection |
| RdsProxyExhaustion | RDS Proxy ConnectionsBorrowed | > 80% of max | 5m | SNS → ops | Approaching DB pool limit |

Each alarm routes to an SNS topic `tirea-ops-alerts-{env}`. Two subscribers in v1: email distribution list + a webhook to internal Slack. Pagerduty integration is a v2 addition once on-call rotation exists.

### Dashboards (CloudWatch)

Three dashboards, each opinionated about what to surface:

**Dashboard 1 — Real-time health.** ALB target health, Fargate task count, APIGW request rate + 4xx/5xx, Bedrock invocations + errors + throttles, RDS active connections, RDS Proxy borrowed connections. One screen, refresh every 30s. This is the "is everything OK right now" view.

**Dashboard 2 — Cost.** Daily Bedrock spend (rolling 7d line chart), per-user token P50/P95/P99, NAT GW data transfer, S3 request count, Fargate CPU-hour. Refresh every 1h. This catches cost regressions.

**Dashboard 3 — User funnel.** Daily new signups, trial-to-paid conversion, daily active users (= unique session_tokens used in 24h), Bedrock-call-per-user histogram. Refresh every 1h. Product-team-facing.

CDK pattern: each Stack defines its own dashboard widgets via `cloudwatch.Dashboard.addWidgets()`; ObservabilityStack composes them into the three above. Keeps widget definitions next to the resources they monitor.

### Logging

| Log group | Retention dev | Retention prod | KMS encrypted |
|---|---|---|---|
| `/aws/lambda/tirea-*` | 7 days | 30 days | Yes (data CMK) |
| `/aws/ecs/tirea-hocuspocus` | 7 days | 30 days | Yes |
| `/aws/apigateway/tirea-api` | 3 days | 30 days | Yes |
| `/aws/rds/cluster/tirea/postgresql` | 14 days | 90 days | Yes |
| `tirea-audit-events` (cross-system) | 30 days | 365 days | Yes |
| `aws-cloudtrail-logs-{acct}-mgmt` (CloudTrail) | n/a — S3 | n/a — S3 (90d) | Yes |

Two log discipline rules:

1. **Never log request/response bodies in /llm or /stripe Lambdas.** Enforced by `LOG_BODY=false` env var + code review checklist + Lambda Powertools schema (logs go through a typed logger that doesn't accept body fields).
2. **PII minimization.** Logs may contain `user_id` (UUID), `session_token` last-4-chars, `device_label`. Logs must NOT contain email, IP-as-identifier (only IP-as-diagnostic in audit_log), or any cryptographic material.

### Tracing

X-Ray enabled on Lambda + APIGW. Key traces to inspect:

- `/llm/companion` end-to-end: APIGW → authorizer → /llm Lambda → DynamoDB → Bedrock → response. Look for the Bedrock segment as the dominant latency.
- `/auth/login/verify` end-to-end: APIGW → authorizer (cache miss) → /auth Lambda → Aurora (passkey lookup) → DynamoDB (session put) → response.
- Hocuspocus connection lifecycle: ALB → Fargate task → DynamoDB (session validate) → Postgres (load doc metadata) → S3 (load snapshot) → connection established. Spotting cold-start S3 GET latency here matters.

X-Ray cost: $5 per million traces; sampling default to 5% in prod is the standard knob. Adjust upward when debugging specific issues.

### SOC 2 evidence trail

A SOC 2 Type II audit requires evidence that controls exist AND were operating during the audit period. Observability outputs that satisfy this:

- **CloudTrail management events** in S3, 90-day retention, KMS-encrypted, MFA-delete-protected → "we logged all admin actions."
- **Audit log** in Postgres (`audit_log` table) → "we logged all user actions affecting their data."
- **Alarms with notification subscribers** → "we monitored for security events." (Specifically: failed-login alarm, IAM-policy-change alarm, root-account-usage alarm.)
- **Quarterly access reviews** → manual but trackable via a checklist + CloudTrail evidence of who has what role.
- **Backup verification** → monthly restore test from Aurora snapshot into an isolated env, logged.

The infra captures the evidence; the audit narrative will need a small `/docs/security/` body of text describing how the controls work. Deferred to when SOC 2 actually becomes a requirement.

### CDK construct sketch — Alarm

```typescript
// lib/constructs/critical-alarm.ts
import { Construct } from "constructs";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as actions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as sns from "aws-cdk-lib/aws-sns";

export interface CriticalAlarmProps {
  alarmName: string;
  metric: cloudwatch.IMetric;
  threshold: number;
  evaluationPeriods: number;
  comparisonOperator?: cloudwatch.ComparisonOperator;
  alarmTopic: sns.ITopic;
  treatMissingData?: cloudwatch.TreatMissingData;
  description: string;
}

export class CriticalAlarm extends Construct {
  readonly alarm: cloudwatch.Alarm;

  constructor(scope: Construct, id: string, props: CriticalAlarmProps) {
    super(scope, id);
    this.alarm = new cloudwatch.Alarm(this, "Alarm", {
      alarmName: props.alarmName,
      metric: props.metric,
      threshold: props.threshold,
      evaluationPeriods: props.evaluationPeriods,
      comparisonOperator:
        props.comparisonOperator ?? cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: props.treatMissingData ?? cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmDescription: props.description,
    });
    this.alarm.addAlarmAction(new actions.SnsAction(props.alarmTopic));
    this.alarm.addOkAction(new actions.SnsAction(props.alarmTopic));   // resolution notifications
  }
}
```

**Impact summary:**
- *Cost:* CloudWatch ≈ $25-50/mo at v1 scale (the 8 alarms are negligible; log ingestion is the cost driver). X-Ray ≈ $5/mo. Worth every dollar.
- *Privacy:* enforced by log-body bans + KMS encryption + PII minimization rules.
- *Security:* materially improved — without these alarms, the Bedrock cost runaway scenario has no detection. CloudTrail audit trail satisfies SOC 2 evidence requirements.
- *Scalability:* dashboards surface scale bottlenecks before they become outages (Aurora CPU, RDS Proxy connection exhaustion).

---

## Disaster recovery + backup strategy

Tirea's recovery posture must distinguish data classes with different RPO/RTO tolerances and design for each appropriately.

### RPO/RTO targets by data class

| Data | RPO target | RTO target | Mechanism |
|---|---|---|---|
| Account metadata (Postgres) | 5 min | 30 min | Aurora PITR (5-min granularity) |
| Encrypted journal blobs (S3) | 0 (versioned) | < 5 min | S3 versioning + cross-region replication (CRR) to us-east-1 |
| Sessions (DynamoDB) | 1 hour | 5 min | PITR; users re-auth if session table is restored from a backup window |
| Audit log (Postgres) | 5 min | 30 min | Same as account metadata |
| Stripe state | Stripe's RPO | n/a | Stripe is the source of truth; we can reconcile from Stripe |
| KMS keys | n/a | n/a (deletion protected) | KMS has its own durability guarantees; 30-day pending-deletion window |

RTO < 30 min for the core tier is achievable single-region; multi-region failover (RTO < 1h) is the v2 target.

### Backup mechanisms by store

**Aurora Serverless v2 PostgreSQL:**

- PITR enabled (5-min granularity, default 7-day retention).
- Automated daily snapshots, 30-day retention (prod) / 7-day (dev).
- **Manual snapshots before risky migrations** — required by the migration runbook.
- **Cross-region snapshot copy** scheduled weekly to us-east-1, KMS-encrypted with a multi-Region key. Provides regional DR with ~1-week RPO acceptable for the catastrophic scenario.

**S3 encrypted blobs:**

- Versioning enabled — accidental deletes are recoverable for 30 days (lifecycle: noncurrent versions → Glacier after 30, expire after 90).
- **Cross-region replication (CRR)** to a paired bucket in us-east-1, KMS-encrypted. Replicates within seconds typically.
- **MFA Delete** enabled on the production bucket — protects against accidental delete bucket / lifecycle misconfiguration.
- Object Lock NOT enabled by default — entries can be permanently deleted by users (right-to-be-forgotten); Object Lock would conflict.

**DynamoDB tables:**

- PITR enabled (35-day window) on `tirea-sessions` and `tirea-usage` (prod).
- `tirea-rate-limits` and `tirea-pair-tokens` skip PITR — ephemeral, regenerable.
- **On-demand backups** can be triggered for major events (pre-launch baseline, pre-large-migration); retained 7 days.

**KMS keys:**

- All data CMKs are **MultiRegion=true** to allow encrypted backups to cross regions without re-encryption.
- Deletion protection: 30-day pending window on data keys; 7-day on dev-only keys.
- Key rotation enabled (1 year, AWS-managed).

### Cross-region replication topology

```mermaid
flowchart LR
    subgraph Primary[us-west-2 — Primary]
        AUR1[(Aurora PG)]
        S31[(S3 blobs)]
        DDB1[(DynamoDB)]
        KMS1[KMS MR key]
    end
    subgraph DR[us-east-1 — DR target]
        SNAP[Snapshot copies]
        S32[(S3 replica)]
        DDB2[(DynamoDB Global Table replica)]
        KMS2[KMS MR replica]
    end
    AUR1 -. weekly snapshot copy .-> SNAP
    S31 -. CRR (near-real-time) .-> S32
    DDB1 -. Global Tables (eventual) .-> DDB2
    KMS1 -. multi-Region replica .-> KMS2
```

DynamoDB Global Tables is the right answer for the session table — if us-west-2 is gone, sessions are immediately readable in us-east-1. Cost: 2× write cost for the replicated tables (still tiny in absolute terms).

### Failure mode runbooks

**1. Single AZ outage in us-west-2.**

- ALB + Fargate auto-redistribute to surviving AZ (NAT gateway redundancy in prod handles this).
- Aurora SLS v2 fails over to another AZ (~30s).
- No human action needed; alarms fire for visibility.

**2. us-west-2 region outage.**

- Manual failover. The runbook:
  1. Confirm regional impact via AWS Health Dashboard.
  2. Update Route 53 health-check-based failover record to point at us-east-1.
  3. Promote Aurora cross-region snapshot to a live cluster in us-east-1.
  4. CloudFront origins update to us-east-1 APIGW + ALB.
  5. Communicate via status page within 30 min of outage start.
- RTO realistic: 1-2 hours (snapshot promotion is the slow step).
- RPO: 5 min (last snapshot copy was up to 1 week old → use S3 CRR's near-real-time data + Aurora snapshot up to 5 min before failure; reconcile any gap).
- Deferred to v2 per marketing brief, but the topology above lays the groundwork.

**3. AWS account compromised (control plane).**

- Pre-condition: detected via CloudTrail anomaly alarm (root-account-usage, unexpected-IAM-changes).
- Runbook:
  1. Rotate root account password + revoke all MFA tokens.
  2. Disable all IAM users + access keys; preserve roles for the OIDC pipeline.
  3. Snapshot Aurora and DynamoDB immediately as a forensic baseline.
  4. Engage AWS Support (Premium tier).
  5. Review CloudTrail for last 30 days; identify suspicious actions.
  6. Restore from pre-compromise snapshots if data integrity compromised.
- Customer impact: degraded service during snapshot/restore; communicate.
- KMS keys are the most critical asset — they cannot be exfiltrated even by root account (the key material never leaves KMS), but they can be *deleted*. The 30-day pending-deletion window is the safety net.

**4. KMS key accidentally scheduled for deletion.**

- AWS sends email warnings during the 30-day pending window.
- Runbook: cancel the deletion (`aws kms cancel-key-deletion`).
- Mitigation: IAM policy denies `kms:ScheduleKeyDeletion` to non-break-glass principals; alarm on the action via CloudTrail.

**5. Ransomware / mass data corruption attempt.**

- Vector: a leaked deployment role can `cdk destroy` or call DELETE on resources.
- Mitigations stacked: S3 versioning catches single-object deletes; MFA-Delete catches bucket deletion; Aurora deletion protection blocks cluster deletion; cross-region replication means a wipe in us-west-2 doesn't touch us-east-1; CloudTrail audit identifies the action and principal.
- Forensic restore: prefer cross-region replica (clean baseline) + PITR for last-known-good in primary.

**6. User-initiated mass delete (account closure).**

- Soft delete window 30 days; user can undo by simply logging in (sets `deleted_at=null`).
- After 30 days, hard delete cascade. S3 lifecycle handles the blobs; SQL CASCADE handles the relations.
- Auditable via `audit_log` (event=`account.deleted` with `event_data={hard_delete_at}`).

### DR drill schedule (when adopted in v2)

- **Monthly:** test Aurora restore-from-snapshot into an isolated VPC; verify data integrity; tear down.
- **Quarterly:** test full regional failover in a staging account (not prod).
- **Annually:** game-day simulation — full incident response from detection through customer comms.

Drill outputs flow to the SOC 2 evidence trail.

**Impact summary:**
- *Cost:* CRR S3 + cross-region snapshot copy ~$30-80/mo at v1 scale. DynamoDB Global Tables ~$15/mo extra for sessions. Reasonable.
- *Privacy:* preserved — DR replicas store the same ciphertext; KMS multi-Region keys mean the same encryption boundary.
- *Security:* materially improved against single-region failures, AWS account compromise, ransomware vectors.
- *Scalability:* DR posture works at any scale; the runbook timing is data-volume-dependent and should be re-tested annually.

---

## Cross-cutting cost optimization sweep

Bedrock dominates costs (~95% at scale); everything else is rounding error. Still, the rounding errors matter at idle. This pass identifies every optimization opportunity in the design, ranked by impact.

### High-impact optimizations (already in the design)

1. **Graviton ARM64 everywhere applicable** — Fargate Hocuspocus + Lambda functions both use ARM Graviton. ~20% cheaper than x86 with equivalent or better Node.js performance. *Already specified.*
2. **Fargate Spot at 70% weight** for Hocuspocus — Spot is ~70% cheaper than on-demand; the sticky-session design tolerates occasional Spot reclaim (8-hour cookie; reconnect on disconnect). *Already specified.*
3. **Aurora Serverless v2 min 0.5 ACU** — scales to floor when idle. Aurora SLS v2 cannot truly scale to zero, but 0.5 ACU = ~$45/mo per cluster idle. *Already specified.*
4. **API Gateway HTTP API (not REST)** — ~70% cheaper than REST API ($1/M req vs $3.50/M). Same authorizer support. *Already specified.*
5. **DynamoDB on-demand for low-traffic tables** — at projected scale, on-demand is dramatically cheaper than provisioned (no capacity planning). *Already specified.*
6. **S3 bucket-key enabled** — reduces KMS API calls by ~99%; almost a free win. *Already specified in construct.*
7. **VPC endpoints for Bedrock, S3, Secrets Manager** — keeps traffic off NAT GW; NAT is $0.045/GB; Bedrock + S3 transfer at scale would be significant. *Already specified.*

### Medium-impact opportunities to consider

8. **Bedrock prompt caching.** Claude on Bedrock supports prompt caching as of Q4 2025 — cache the ~500-token system prompt for $0.30/M cache-write + $0.03/M cache-read. Companion calls have a stable system prompt → 30-50% input-token cost reduction. *Add to v1.1 backlog.*
9. **Compute Savings Plans** — once Fargate baseline is stable (~3 months post-launch), commit to a 1-year Compute Savings Plan covering the Hocuspocus baseline. ~17% discount for Fargate. *Defer until usage is predictable.*
10. **Aurora I/O-Optimized cluster** — for high-I/O workloads, I/O-Optimized eliminates per-I/O charges in exchange for ~30% higher ACU cost. Worth modeling once we have I/O metrics; for v1 we're write-light and the standard model is cheaper.
11. **Single NAT Gateway in dev** — dev environment uses 1 NAT instead of 2-AZ; saves ~$33/mo. *Already specified.*
12. **CloudFront Origin Shield** — adds a regional cache layer in front of origins. Worth enabling if cache-hit-rate analysis shows churn against the SPA + static assets. *Defer until measured.*
13. **Lambda right-sizing.** Default Lambda memory in sketches is 256 MB (authorizer) and 1024 MB (`/llm`). Power Tuning the actual code in dev can find the cost/performance sweet spot. *Run AWS Lambda Power Tuning post-launch.*

### Low-impact opportunities (mention for completeness)

14. **Reserved Instances are not applicable** — Fargate, Lambda, Aurora SLS v2 use Savings Plans / Reserved Capacity, not RIs.
15. **Log retention tuning** — 30 days prod / 7 days dev is already aggressive. Lower would impair debugging.
16. **DynamoDB TTL** auto-deletes expired sessions — already specified; saves storage cost vs explicit cleanup jobs.

### What we deliberately don't optimize

- **NAT Gateway** is expensive (~$33/mo per gateway + $0.045/GB) but the alternatives (NAT instances, VPC-less Lambda) trade availability or security for cost. Accept the NAT cost; mitigate via VPC endpoints for high-traffic services.
- **Multi-AZ Aurora** in prod (2 readers minimum) is not yet specified — single writer is fine for v1; add readers when read latency or HA require. ~$45/mo per additional ACU.
- **WAF** is ~$25/mo + $1/M requests — keep it; the cost-protection value of blocking abuse before it hits Bedrock far exceeds WAF spend.

### Cost projection refresh (with optimizations)

At 12K paid users post all optimizations:

| Component | Monthly | Notes |
|---|---|---|
| Bedrock (Companion + distillation, no caching) | $14,625 | Dominant variable cost |
| Bedrock (Companion + distillation, WITH prompt caching) | $11,200 | -23% from prompt caching |
| Aurora SLS v2 (prod) | $180 | 1.5 ACU avg |
| Fargate Hocuspocus (Spot mix) | $75 | 2 tasks avg |
| Lambda + APIGW | $80 | Bursty |
| DynamoDB (on-demand, 4 tables) | $25 | Including Global Tables for sessions |
| S3 + CloudFront | $90 | Including CRR |
| WAF | $25 | |
| RDS Proxy | $13 | |
| NAT GW | $66 | Prod 2-AZ |
| KMS + Secrets Manager | $15 | |
| CloudWatch logs + alarms + X-Ray | $50 | |
| SES | $5 | Trivial volume |
| **Total infra (excl. Bedrock)** | **$624** | |
| **Total with Bedrock + caching** | **$11,824** | ~$0.99/paid user/mo |

That **$0.99/paid user infrastructure cost** is the cleaner number to internalize than the $1.16 marketing figure — confirming the unit economics work at projected scale and leaving ~98% gross margin on the $7/mo retail price.

---

## Security review checklist

A pre-launch security review against OWASP, CIS Foundations Benchmark for AWS, and Tirea-specific E2E threats.

### Identity + access (CIS AWS Foundations Section 1)

- [ ] Root account MFA enabled, root credentials in a hardware safe.
- [ ] No long-lived IAM access keys for human users; all access via SSO or roles.
- [ ] OIDC federation for CI; no GitHub Actions secrets storing AWS keys.
- [ ] IAM policies pass `cdk-nag` AwsSolutions-IAM4 and AwsSolutions-IAM5 (no wildcards, no managed policies for app roles).
- [ ] Service control policies (if AWS Org used) deny CloudTrail disable, KMS deletion-by-non-admin, region opt-in changes.
- [ ] Quarterly access review on a calendar.

### Networking (CIS AWS Foundations Section 4)

- [ ] No security groups allow 0.0.0.0/0 ingress except ALB (and ALB only on 443).
- [ ] VPC flow logs enabled at least on rejected traffic (catches scanning).
- [ ] No publicly exposed RDS — Aurora is in `PRIVATE_ISOLATED` subnets.
- [ ] Lambda is VPC-attached only where it needs to reach Aurora; pure-Bedrock Lambdas stay non-VPC (faster cold start).
- [ ] WAF rules: AWS Managed Rules (Core, Known Bad Inputs, SQLi) + custom rate limit on `/api/llm/*`.

### Data protection

- [ ] All S3 buckets KMS-encrypted, TLS-enforced, public-access-blocked, versioned where appropriate.
- [ ] All DynamoDB tables KMS-encrypted with a customer CMK.
- [ ] Aurora storage encrypted, automated snapshots encrypted with same CMK.
- [ ] CloudWatch logs KMS-encrypted; bodies never logged.
- [ ] Secrets Manager rotation enabled for Aurora credentials (RDS rotation Lambda).
- [ ] Stripe signing secret in Secrets Manager, never in env vars or code.

### Application logic

- [ ] WebAuthn registration with PRF extension; fallback path documented for non-PRF clients.
- [ ] Session tokens are 256-bit random (32 bytes), not predictable.
- [ ] Lambda authorizer 300s cache makes revocation-window explicit; emergency revoke uses Aurora `devices.revoked_at`.
- [ ] Rate limiter atomic ConditionExpression; no read-then-write race.
- [ ] Stripe webhook signature verification + idempotency.
- [ ] No plaintext journal content in any AWS log, metric, or response body to non-owner.

### Privacy posture (Tirea-specific)

- [ ] Server-side code path audit: `/llm` Lambda confirmed to NOT log body. Test in CI with a fixture call + log scan.
- [ ] Hocuspocus tested: server-side code never decrypts CRDT payloads.
- [ ] Distillation moved client-side; JobsStack does not contain a distillation Lambda.
- [ ] Recovery flow requires email verification; recovery_wrapped_mk + recovery_salt are useless without phrase.
- [ ] Account hard-delete cascades all S3 blobs + Postgres rows + DynamoDB sessions.

### Operational security

- [ ] CloudTrail enabled in all regions, logs in versioned S3 with MFA-Delete.
- [ ] GuardDuty enabled (one-click; ~$50/mo at v1 scale).
- [ ] AWS Security Hub enabled (consolidates findings from GuardDuty + Inspector + Macie).
- [ ] Inspector enabled for ECR images (Hocuspocus container scanning).
- [ ] Quarterly security review checklist tracked in `/docs/security/quarterly-review.md` when written.

### Pre-launch penetration test

Engage a third-party pen-test firm 4 weeks before launch. Scope:

- Web app (SPA) — XSS, CSRF, auth bypass, recovery flow abuse.
- API — IDOR (insecure direct object references — esp. blob_refs by user_id), rate-limit bypass, JWT/session token forgery.
- WebAuthn flows — replay, downgrade, MITM in pairing flow.
- Infrastructure — SSRF from `/llm` Lambda, SSRF from Hocuspocus, public S3 buckets.

Budget: ~$15-25K for a comprehensive engagement. Findings tracked in security backlog with remediation deadlines.

---

## Scalability stress test plan

Validate the architecture handles the projected user growth — and identifies the next bottleneck beyond projection.

### Load test targets

| Scenario | Target | Expected bottleneck if exceeded |
|---|---|---|
| Steady-state 12K Companion users | 6 RPS sustained on `/companion`, 60 WSS connections active | Bedrock TPM quota |
| Launch-wave burst | 500 signups in 10 minutes | APIGW + Aurora write throughput |
| Mass distillation Sunday 18:00 | 12K users × 1 distillation = 12K /llm/distill calls over ~2h | Bedrock TPM quota |
| Single user heavy session | 50 companion calls in 5 minutes | Per-user rate limit (intended) |

### Test tooling

- **k6** for HTTP load (API Gateway endpoints). Open-source, scriptable in TypeScript.
- **Artillery** for WebSocket load (Hocuspocus). Supports stateful scenarios.
- **AWS Distributed Load Testing** solution (CloudFormation) for big-burst tests from multiple regions.
- Synthetic traffic targets the **dev** environment, scaled-up to mirror prod capacity temporarily.

### What to measure

- p50, p95, p99 latency for `/companion` end-to-end.
- p99 Bedrock latency (under our control via region/model).
- Fargate CPU + memory at peak; verify autoscale triggers.
- RDS Proxy ConnectionsBorrowed (must stay < 80%).
- Aurora ACU peak; verify auto-scale within configured max.
- Lambda concurrent execution count (default account limit is 1000; request increase to 5000 before launch).
- DynamoDB throttled requests (should be 0 under on-demand if we're not pathological).

### Capacity headroom decision rule

Run the test, measure peak utilization, and require **2× headroom** before launch:

- Bedrock TPM: peak < 50% of quota.
- Lambda concurrency: peak < 50% of account limit.
- Aurora ACU: peak < 50% of max ACU.
- Fargate task count: peak < 50% of max in autoscale config.

Below 2× headroom → bump limits before launch.

### When to re-test

- Pre-launch (mandatory).
- Each scale wave doubles user count (50 → 100 → 250 → 500 weekly invites).
- Before adding any new compute-heavy feature.
- After any major dependency upgrade (Node, Fargate platform version, Bedrock model change).

---

## Final architecture summary — best solutions across four axes

Where the design landed, by criterion:

### Cost
**Conclusion:** ~$0.99 infra + Bedrock per Companion user at 12K-user scale, with prompt caching applied. Bedrock dominates; infrastructure is <5% of variable cost. Optimization sweep identifies prompt caching (-23% Bedrock) and Compute Savings Plans (-17% Fargate when committed). Free-tier COGS is ~$0.01/user/mo (storage + auth only).

### Privacy
**Conclusion:** server NEVER sees plaintext journal content at rest. In-flight plaintext exposure is limited to the `/llm` Lambda's invocation of Bedrock with `LOG_BODY=false` enforced. Weekly distillation moved client-side resolves the only known privacy contradiction in the marketing copy. Key hierarchy (MK wrapped by device_key from passkey PRF + by recovery_key from BIP39 phrase) preserves privacy under server compromise.

### Security
**Conclusion:** defense in depth across four Bedrock-cost gates, Lambda authorizer + Aurora `devices.revoked_at` for session revocation, OIDC federation eliminates long-lived AWS keys, WAF + rate limiting at edge, KMS-encrypted everywhere, MFA-Delete on critical buckets, CloudTrail + GuardDuty + Security Hub for detection. Pre-launch pen-test mandatory. SOC 2 Type II readiness designed in (logs, audit trail, controls) but the audit itself deferred.

### Scalability
**Conclusion:** the architecture is comfortable to ~50K Companion users on its current shape. Aurora SLS v2 max ACU + Fargate autoscale + Lambda concurrency are the three knobs that scale linearly with users. Beyond ~50K: Aurora reader replicas, Bedrock Provisioned Throughput, possibly Bedrock multi-region failover. Hocuspocus on Fargate scales horizontally with connection-count metric (custom CloudWatch metric); the sticky-session pattern is the limiting factor at extreme scale but irrelevant for the first 6-12 months.

The architecture is the **best cost solution** across all four axes I can identify for the product as described:

- It cannot be made cheaper without sacrificing the E2E privacy promise (e.g., server-side search would unlock features but expose data).
- It cannot be made more private without losing the AI features (Bedrock must see plaintext briefly).
- It cannot be made more secure without operationally heavy controls (HSM-backed keys, dedicated VPC peering, etc.) that are disproportionate to the threat model at this scale.
- It cannot be made more scalable without features that don't matter yet (multi-region, Provisioned Throughput, EKS) — and the migration paths to those are documented.

---

## Notes / deferred decisions

Resolved during the writing of this spec:

- ✅ **Weekly distillation** — moved client-side (PWA periodic sync, iOS Safari foreground fallback).
- ✅ **Stripe lifecycle** — fully modeled (state machine + webhook + reminders + degradation).
- ✅ **Observability + alarms** — eight critical alarms specified with thresholds and remediation.
- ✅ **CI/CD safety** — OIDC federation + PR-diff comments + prod approval gate + drift detection.
- ✅ **Disaster recovery** — RPO/RTO targets per data class + six failure-mode runbooks.

Deferred to v2 / post-launch:

- **Bedrock Provisioned Throughput** — pay-as-you-go is cheaper until ~20K daily companion calls. Revisit once telemetry exists.
- **Multi-region failover** — explicit v2 target. Cross-region snapshot + S3 CRR + DynamoDB Global Tables already specified in DR section as foundations.
- **Bedrock prompt caching** — Q4 2025 feature. Add to v1.1 backlog; -23% Bedrock input cost.
- **Compute Savings Plans** — commit after 3 months of stable Fargate baseline.
- **HIPAA** — not a current requirement; every service chosen is HIPAA-eligible. No re-architecture needed when the requirement appears.
- **Mobile native shell** — marketing shows Mobile preview but iOS native shell is needed for PWA periodic sync on iOS. Out of v1 scope.
- **Aurora I/O-Optimized** — revisit once I/O metrics show whether the model would save money at our actual read/write ratio.
- **Lambda Power Tuning** — run post-launch against real workloads; right-size memory.
- **Pen-test engagement** — schedule 4 weeks pre-launch; $15-25K budget.

Open product/design decisions (need stakeholder input, not infra):

- **iOS Safari distillation** — accept best-effort foreground? Or build native shell?
- **Email-less accounts** — allow? Trade-off: recovery becomes phrase-only.
- **PRF extension fallback** — gate signup on PRF support, or always require a password fallback?
- **Stripe Tax** — enable for automatic VAT/GST? +0.5% fee.
- **Annual prepay** — offer $60/yr at signup or only after trial?

---

## How to use this spec

This document is the single source of truth for Tirea's AWS infrastructure design through v1. Read it top-to-bottom for full context; jump to a section heading via the table of contents (rendered by GitHub / most markdown viewers) for targeted reference.

When implementing:

1. Set up the AWS accounts (one billing org, `tirea-dev` + `tirea-prod` member accounts).
2. Bootstrap CDK in both accounts (`cdk bootstrap`).
3. Create the GitHub OIDC providers + deployer roles (one-shot manual setup; or a bootstrap CDK stack).
4. Implement stacks in the order from the **Implementation phases** section.
5. Reference **CDK construct sketches** as starting templates; full implementations may diverge as needed.
6. Run the **Verification** checklist after each stack deploy.
7. Schedule the pre-launch pen-test 4 weeks before public launch.
8. Re-run the **Scalability stress test plan** before each wave doubles user count.

When changes are proposed to this spec:

- Each section's **Impact summary** (cost / privacy / security / scalability) must be updated for material changes.
- Any change to E2E encryption boundaries requires a full security review checklist re-walk.
- Cost projection updates trigger a unit-economics review with whoever owns pricing.
