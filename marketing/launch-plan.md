# Launch plan

The shape of how Tirea opens to users — from waitlist signup through to public launch — and what's locked vs. open at each phase.

This document is internal-facing strategy. It does not need to follow the Tirea brand voice rules (which apply to user-facing copy in `marketing-copy.md`).

## Decision summary

| Decision | Choice | Status |
|---|---|---|
| Launch shape | Waitlist → wave-based beta → public launch | ✅ Locked |
| Beta access duration | 3 months full Companion access, free, no card | ✅ Locked |
| Trial-end behavior | User picks: continue paid, continue free, or export and leave | ✅ Locked |
| Founder rate | $5/mo permanent for original waitlist cohort (vs. $7/mo standard) | ✅ Locked |
| Wave size | 50 / 200 / 500 users per week — choice depends on funding | ⚠️ Open — see costs-and-funding.md |
| Public launch trigger | After waitlist ~exhausted OR fixed date | ⚠️ Open |

## Phase 0 — Waitlist (pre-launch)

**Goal:** Validate demand for free. Capture emails. Buy time to harden the build.

**Deliverable:** A landing page replacing the current marketing hero CTA. Email capture form. No other changes.

**Duration:** Until you've collected enough waitlist signups to feel confident in beta demand. Realistic floor: 4–8 weeks. Realistic ceiling: as long as it takes.

**Key copy** (Tirea voice, see `marketing-copy.md` for the source-of-truth):
> "Tirea is opening to a small group of writers in [month]. Share your email if you'd like to be on the list."

**No urgency tactics.** No countdown timer, no "300 spots left," no FOMO copy. The brand explicitly rejects gamification.

**Metrics to watch:**
- Total signups
- Signups per day (trend, not absolute)
- Source of signups (organic vs. referral)
- A small qualifier field: *"What kind of journaling are you hoping for?"* Optional. Free text. Reveals intent and gives marketing material for later.

**Cost:** Effectively $0. Just hosting a landing page + an email list (Buttondown, Resend, or similar — all <$10/mo at small scale).

## Phase 1 — Beta invites

**Goal:** Onboard waitlist users in waves so that COGS scales smoothly. Validate conversion rates before scaling.

**Duration:** 3–6 months depending on wave size and waitlist length.

**Cadence:** Pick one wave size and stick with it for the first 4 waves. Adjust upward only if conversion rate is healthy.

| Wave size | Pace | Trial users at peak (week 12) | Peak Bedrock COGS | Cumulative beta COGS |
|---|---|---|---|---|
| **Slow** | 50/wk | ~600 | ~$700/mo | ~$3.5K |
| **Moderate** | 200/wk | ~2,400 | ~$2.8K/mo | ~$14K |
| **Aggressive** | 500/wk | ~6,000 | ~$7K/mo | ~$35K |

(See `costs-and-funding.md` for the full cost model.)

**Invite mechanics:**
- Each Friday evening, send a wave of N invite codes via email to the next batch on the waitlist (chronological order — first signed up, first invited).
- Invite email is one paragraph in Tirea voice. No marketing fluff.
- Codes expire in 7 days. Unredeemed codes return to the waitlist queue (next person up).

**What invitees get:**
- Full Companion-tier access for 3 months (sync + AI replies + weekly distillation + ambient retrieval + voice inference)
- No credit card required at signup
- A clear, gentle reminder of when their 3 months ends

**During the trial:**
- No nagging. No popups. No "X days left!" banners.
- A small status item lives in Settings: *"Companion access through [date]"*. That's it.
- At day 75 (15 days remaining): one quiet email reminding them of the date.
- At day 88 (2 days remaining): one quieter email with the three transition options laid out plainly.

## Phase 2 — Trial-end transition

**Goal:** A graceful, respectful conversion event that doesn't damage the brand.

**Three explicit options at trial-end** (see `pricing.md` for fuller mechanics):

1. **Continue with Companion** — $7/mo or $60/year (or **$5/mo permanent founder rate** for original waitlist cohort). Sync + AI continue uninterrupted. One tap to subscribe.
2. **Continue free** — keep journaling on a single device forever. Sync stops gracefully (data freezes on the device they're currently active on; other devices go inactive). AI stops. Notebook preserved as a static artifact of the trial.
3. **Export and leave** — encrypted export of their full journal. No questions. Always available, not just at trial-end.

**The transition UX is the most fragile moment in the entire product.** Mishandled, it tanks the brand.

**Principles:**
- No data is ever deleted at the transition. Free users keep all their writing.
- The user is told what's happening before it happens, in calm prose.
- The user can change their mind later (free → paid is one tap; paid → free is also one tap).
- Export is *always* available, not just at trial-end. This signals trust.

**Status indicator UX:**
The trial countdown should never feel like a paywall countdown. Suggested copy in Settings:
> "Companion access through Friday, August 7. After that, you can keep journaling on this device for free, or continue with Tirea + Companion for $5/month."

That's it. No urgency. No "ACT NOW." The user has 3 months — they don't need pressure.

## Phase 3 — Public launch

**Goal:** Open Tirea to anyone, no waitlist or invite required.

**Trigger** (one of):
- Waitlist exhausted (everyone has been invited)
- Fixed date (e.g., Tirea's first birthday, or a specific marketing moment)
- Conversion rate from beta is healthy enough to justify uncapped onboarding

**What changes:**
- Marketing site CTAs change from "Join the waitlist" to "Begin"
- Signup flow no longer requires an invite code
- Trial length shortens from 3 months to ~30 days (post-launch dynamics differ; habit formation is less critical at scale)
- Founder rate is no longer offered to new signups

**What doesn't change:**
- Existing founder-rate users keep their rate forever
- Pricing tiers (Free / Companion at $7/mo)
- Free tier scope (single device, no AI)
- Trial-to-free transition mechanics

## Timeline (illustrative — slow path, ~6 months to first revenue)

```
Week  Phase                                    Action
────────────────────────────────────────────────────────────────────────────
−6    Waitlist landing page goes live          Email capture only
0     First beta wave invited (50 users)       3-month trial starts
4     Wave 4 onboarded (~200 trialing)         No revenue yet
8     Wave 8 onboarded (~400 trialing)         No revenue yet
12    Wave 12 onboarded (~600 trialing)        First wave nears trial-end
13    First wave transitions                   First paid users; first revenue
24    Steady state (~1,200 active, ~250 paid)  ~$1,750/mo MRR
36    Public launch                            CTA changes from waitlist to begin
```

## What's locked vs. open

### Locked
- ✅ Waitlist → wave-based invites → public launch is the shape
- ✅ 3-month trial with full Companion access, no card required
- ✅ Three explicit options at trial-end (continue paid / continue free / export and leave)
- ✅ Founder rate at $5/mo permanent for original waitlist cohort
- ✅ Email-only waitlist signup (no other gating)
- ✅ Email cadence during trial: day 75 + day 88 only

### Open (decide before Phase 1 begins)
- ⚠️ Wave size — depends on funding. See `costs-and-funding.md`.
- ⚠️ Public-launch trigger — exhaustion vs. fixed date.
- ⚠️ Email service provider — Buttondown vs. Resend vs. self-hosted with SES.
- ⚠️ Should waitlist signup ask the *"what kind of journaling are you hoping for?"* qualifier? (Marketing data vs. friction tradeoff.)

### Open (decide later, not blocking)
- ⚠️ Referral mechanic — give existing waitlist users skip-the-line invites for friends? Brand-fit vs. gamification risk.
- ⚠️ Should beta users get a "founder badge" or similar persistent recognition in-app? Brand says probably no, but worth revisiting.
