# Costs and funding

What it actually costs to run Tirea, and the realistic ways to pay for it before revenue catches up.

## Cost shape — at a glance

Tirea has four cost surfaces, in descending order of variable cost:

1. **Bedrock (LLM)** — scales linearly with active paid-user count. Dominant variable cost.
2. **Sync infrastructure** — Hocuspocus server CPU, bandwidth, encrypted blob storage. Scales with paid users; small per-user but non-zero.
3. **Free-tier infrastructure** — auth endpoints, account metadata storage. Effectively flat per user; near-zero in absolute terms.
4. **Operational** — domain, email service, payment processing, monitoring, support tools. Mostly flat one-time setup or small monthly fees.

## Beta launch — month-by-month spend

The "3-month free Companion trial" model means each invited user costs ~$3.50 of Bedrock COGS over the trial window. Wave size determines monthly burn.

### Slow path — 50 invites/week

| Month | Cumulative trial users | Active in trial | Monthly Bedrock | Notes |
|---|---|---|---|---|
| 1 | 200 | 200 | ~$235 | All in trial |
| 2 | 400 | 400 | ~$465 | All in trial |
| 3 | 600 | 600 | ~$700 | All in trial; first wave nears trial-end |
| 4 | 800 | ~600 | ~$700 | First conversions begin |
| 5 | 1,000 | ~600 | ~$700 | Steady-state trial population |
| 6 | 1,200 | ~600 | ~$700 | Beta funnel established |
| **6mo total** | | | **~$3.5K** | |

Plus infrastructure: ~$50–100/month (Fly.io shared CPU, R2 storage, Hocuspocus runtime, Postgres). Total infra over 6 months: ~$300–600.

**Total slow-path budget: ~$5–10K** assuming you have personal runway for living expenses.

### Moderate path — 200 invites/week

| Month | Cumulative trial users | Active in trial | Monthly Bedrock |
|---|---|---|---|
| 1 | 800 | 800 | ~$925 |
| 2 | 1,600 | 1,600 | ~$1,850 |
| 3 | 2,400 | 2,400 | ~$2,775 |
| 4 | 3,200 | ~2,400 | ~$2,775 |
| 5 | 4,000 | ~2,400 | ~$2,775 |
| 6 | 4,800 | ~2,400 | ~$2,775 |
| **6mo total** | | | **~$14K** |

Plus infrastructure: ~$200–400/month. Total: ~$15–18K over 6 months.

### Aggressive path — 500 invites/week

| Month | Cumulative trial users | Active in trial | Monthly Bedrock |
|---|---|---|---|
| 1 | 2,000 | 2,000 | ~$2,300 |
| 2 | 4,000 | 4,000 | ~$4,650 |
| 3 | 6,000 | 6,000 | ~$7,000 |
| 4 | 8,000 | ~6,000 | ~$7,000 |
| 5 | 10,000 | ~6,000 | ~$7,000 |
| 6 | 12,000 | ~6,000 | ~$7,000 |
| **6mo total** | | | **~$35K** |

Plus infrastructure: ~$500–1,000/month. Total: ~$40–45K over 6 months.

## Free-tier ongoing cost (post-trial users who stayed free)

Free users have no AI calls, no sync, no bandwidth. Their footprint is:

- Account metadata row (UUID + salt + optional email + passkey credential public key): ~bytes
- Auth roundtrip per unlock (passkey signature verification): microseconds of CPU

Per-user ongoing operator cost:

| Free users | Storage | Auth traffic | Monthly infra cost |
|---|---|---|---|
| 10K | ~10 MB | ~1 RPS sustained | ~$1 |
| 100K | ~100 MB | ~12 RPS sustained | ~$5–20 |
| 1M | ~1 GB | ~115 RPS sustained | ~$50–200 |
| 10M | ~10 GB | ~1.2K RPS sustained | ~$500–2K |

Free users are genuinely a rounding error against paid revenue. **One paid user covers ~600 free users at the 100K-user scale.**

The dominant free-tier cost at scale is **customer support time**, not infrastructure. Mitigations:
- Aggressive self-service recovery flow (already designed)
- Clear error states in the app (no support email surfaced until clearly needed)
- Public help docs that handle the top 80% of issues
- Community forum (Discord, Discourse) instead of 1-1 email support for the long tail

## Cloud credits to apply for

These reduce burn, don't replace cash, but can cut your launch budget by 30–80%.

### AWS Activate
- $1K–$100K of AWS credits depending on stage and accelerator partner.
- **Includes Bedrock.**
- Application: direct via AWS Activate portal, or through a partner accelerator (YC, Techstars, etc.) for higher amounts.
- Apply: https://aws.amazon.com/activate/
- Realistic for Tirea: $5K–$25K range without accelerator. $50K+ if accepted into a partner program.

### Anthropic credits
- Periodic programs for early-stage AI startups.
- Direct contact via developer relations or sales.
- Less predictable than AWS Activate but worth asking. Can cut Bedrock COGS dramatically when granted.

### Cloudflare for Startups
- Free tier of paid Cloudflare features (Workers, R2, KV, D1) for eligible startups.
- Application via partner accelerator or directly.
- Apply: https://www.cloudflare.com/forstartups/
- Useful if you split off the static / blob-storage portion of the backend to Cloudflare.

### Fly.io
- Has occasionally offered startup credits — not a structured program.
- Worth emailing them directly with a one-paragraph pitch.

### GitHub for Startups
- Various dev-tool credits bundled (CI minutes, Copilot seats, etc.).
- Marginal but free.

**Recommended sequence for cloud credits:**
1. Apply for AWS Activate today (works in parallel with everything else).
2. Email Anthropic dev-rel a one-paragraph note about Tirea once the waitlist landing page is live.
3. Apply for Cloudflare for Startups when you're standing up the production environment.

## Funding options, ranked by fit for Tirea

### 1. Bootstrap (most defensible, slowest)

You self-fund the launch. Realistic budget: **$5–10K + 6–12 months personal runway**.

**Pros:**
- Full control. No dilution.
- "Made slowly" brand is genuinely true.
- No investor pressure to grow faster than the brand allows.
- You learn the product economics before scaling.

**Cons:**
- Slowest growth.
- Personal financial risk if it doesn't work.
- Limited marketing budget.

**Right for Tirea if:** You have savings, a partner with income, a flexible job, or are willing to keep the build part-time.

### 2. Pre-sale lifetime memberships

Sell a "founder lifetime" pass for ~$300–500 to the first N waitlist signups. Standard Notes did this and it worked — they're still around years later.

**Math:**
- 200 waitlist signups × $300 = **$60K in pre-revenue**
- Covers a full year of moderate-pace launch
- Each lifetime user converts ~$84/year × 5 years = $420 of would-be subscription revenue into one upfront $300 payment — slight discount but huge cash-flow benefit.

**Pros:**
- Cash up front, before any product is shipped.
- Self-selecting high-conviction early users.
- Validates demand with money, not just emails.
- Brand-aligned phrasing: *"If you'd like to support Tirea before we open, you can claim a founder pass — yours for as long as Tirea exists."*

**Cons:**
- You commit to delivering and supporting these users forever.
- If Tirea fails, lifetime users have a real grievance.
- Requires legal language about what "lifetime" means if the company shuts down.

**Right for Tirea if:** You want non-dilutive funding and your waitlist has shown high engagement.

### 3. Indie / consumer-friendly accelerators

| Accelerator | Investment | Equity | Fit |
|---|---|---|---|
| **Y Combinator** | $500K | 7% | Highest signal, hardest to get in. AI consumer apps still welcome. |
| **Calm Company Fund** | ~$1M | varies | Explicitly focused on calm/sustainable companies. Tirea's voice fits the thesis perfectly. |
| **Tiny Seed** | $120K | 8–12% | Bootstrappy SaaS focus. |
| **Indie.vc** | varies | revenue-based, no equity | Alternative model — repays from revenue, not equity. |
| **On Deck** | varies | fellowship | Network-led; good for solo founders. |

**Pros:**
- Capital + network + validation in one package.
- Many include cloud credits and tooling.
- Reduces fundraising distraction post-acceptance.

**Cons:**
- Equity dilution.
- Time-bounded program intensity.
- Acceptance rates are low.

**Right for Tirea if:** You can frame the product clearly, have some early traction (even just a healthy waitlist), and want to compress the fundraising cycle.

### 4. Angel round

$25K–$200K from individual investors. SAFE at a $5–10M cap typical for pre-seed consumer.

**Tirea's pitch shape:**
- E2E encrypted AI journal
- Paid subscription model with unit economics already validated ($1/mo COGS, $7/mo revenue, ~85% gross margin at Sonnet)
- Privacy + AI + consumer story (rare combination)
- Real engineering depth (full-stack scaffolded, not vaporware)

**Investor archetypes to look for:**
- Privacy-tech investors (Signal-adjacent, Brave-adjacent)
- Mental-health / wellness operators turned investors
- Journaling-curious founders (Notion, Obsidian, Roam alumni)
- Calm-company believers (Basecamp / DHH-adjacent network)

**Pros:**
- Material capital ($50–200K typical).
- Investor network for hiring, partnerships, cloud credits.
- Validation signal for press / hiring later.

**Cons:**
- Equity dilution at uncertain valuation.
- Investor expectations to grow faster than the brand allows.
- Time cost of fundraising (3–6 months of focused effort).

**Right for Tirea if:** You're prepared to commit full-time and want to grow faster than bootstrap allows.

### 5. Privacy / digital-rights grants

Small ($5K–$25K) but free money — pure non-dilutive.

| Grant | Scope | Realistic |
|---|---|---|
| **Mozilla Builders** | Privacy-respecting consumer apps | Yes, Tirea fits the thesis |
| **NLnet Foundation** | European, technical, broad scope | Yes, has funded similar projects |
| **EFF** | Digital rights | Less direct fit but worth asking |
| **Internet Society** | Privacy / free speech | Marginal |

**Cons:**
- Slow application cycles (3–6 months from submission to funding).
- Smaller amounts.
- Some require open-source release of components.

**Right for Tirea if:** You have time to fill out applications and the privacy story is documented well.

### 6. Friends & family / convertible note

$10–50K from people who know you. Convertible note or SAFE.

**Pros:**
- Simplest funding mechanism.
- Lowest friction.
- People who know you might believe in you when no one else does yet.

**Cons:**
- Relationships at risk if it fails.
- Often valued informally, can lead to cap-table mess later.
- Be honest about risk.

**Right for Tirea if:** You have someone in your network who genuinely wants to back you and understands the risk.

## Recommended sequence

For a solo founder who wants to launch Tirea on a realistic budget:

1. **This week:** Apply for AWS Activate. Costs nothing, gets you $1–25K of credits within ~2 weeks.
2. **This week:** Email Anthropic dev-rel about Tirea. Brief paragraph, no pitch deck. Sometimes results in credits.
3. **Next 4 weeks:** Build the waitlist landing page (the smallest possible launch surface). Start collecting emails. Validates demand for $0.
4. **At ~500 waitlist signups:** Decide:
   - **If personal runway is comfortable:** stay bootstrapped. Slow path. ~$5–10K total cash needed.
   - **If runway is tight:** raise small angel round on the strength of waitlist. $25–100K target.
   - **If demand looks strong:** consider founder-lifetime pre-sale to the original waitlist. Non-dilutive cash.
5. **At first beta wave:** apply for Cloudflare for Startups + GitHub for Startups credits. Reduce ongoing burn.
6. **At ~1K paid users:** revisit. By then you have unit economics, retention data, and real leverage. This is the right moment to consider YC or Calm Company Fund if you want to scale faster than bootstrap allows.

## What to avoid

- **Classic VC seed round** ($1M+ at $5M+ pre). Pressure to grow fast structurally fights the Tirea brand. The product becomes "make this enormous" instead of "make this true."
- **Heavy paid-acquisition channels** (Google Ads, Facebook Ads, paid influencers). Tirea's audience self-selects via word-of-mouth and editorial channels (substack, podcasts, books). Burning ad spend pre-PMF is wasteful.
- **Loans / RBL pre-revenue.** No debt instruments work pre-revenue, and you don't want personal liability.
- **Crowdfunding (Kickstarter / Indiegogo).** Hype-driven, supporters expect specific deliverables, brand-fit is poor for a quiet product.

## What's locked vs. open

### Locked
- ✅ Cost model (above) is accurate within ±20% based on architecture decisions
- ✅ Free-tier infrastructure cost is structurally near-zero
- ✅ Recommended sequence (above) for bootstrap path

### Open
- ⚠️ Wave size for beta — depends on funding decision (slow / moderate / aggressive)
- ⚠️ Funding path — depends on user's personal runway and risk tolerance
- ⚠️ Whether to do a founder-lifetime pre-sale — depends on waitlist demand
