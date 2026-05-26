# Tirea Specs

This directory contains design specifications for Tirea — the privacy-first AI journaling product housed in this repo. Specs are markdown-only design artifacts: they document architectural decisions, trade-offs, and intent. Implementation code lives elsewhere (in `/server`, `/src`, eventually `/infra`).

## Index

### Infrastructure
- **[infra/aws-cdk.md](infra/aws-cdk.md)** — Comprehensive AWS infrastructure spec covering compute, data, networking, auth, billing, observability, DR, and cost optimization. ~2,400 lines, table-of-contents driven.

## Reading order for new contributors

If you're new to the project, read in this order:

1. **`/marketing/`** — Product context, target users, brand voice, pricing model. The "why" of Tirea.
2. **`/specs/infra/aws-cdk.md`** — How the system is architected on AWS. Start with the **Context**, **Decision rationale**, and **Architecture** sections; deep-dive sections (Auth, Data model, Bedrock cost) can be read on demand.
3. **`/server/`** and **`/src/`** — The code that implements (or will implement) the spec.

## What belongs in /specs

- Architecture decisions with trade-off rationale.
- Sequence diagrams, data-flow diagrams, threat models.
- Cost/security/privacy/scalability analyses.
- Migration plans, deprecation paths.
- API contract specifications (when they cross system boundaries).

## What does NOT belong in /specs

- Source code (lives in `/server`, `/src`).
- Runbooks (will live in `/docs/runbooks/` when written).
- Ephemeral planning notes (use git branches or local files).
- Marketing or product copy (lives in `/marketing/`).

## Updating a spec

When materially changing a system that has a spec:

1. Update the spec first, in a PR.
2. Reviewers approve the design before implementation begins.
3. Implementation PRs reference the spec section they implement.
4. If implementation discovers the spec was wrong, fix the spec in the same PR.

The spec is the source of truth for *intent*; the code is the source of truth for *what currently runs*. They should agree.
