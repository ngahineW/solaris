# Pricing

The model, the math, and the mechanics of the trial-to-free transition.

## Decision summary

| Decision | Choice | Status |
|---|---|---|
| Tier shape | Free + Companion subscription | ✅ Locked |
| Free tier scope | Single device, full editor, full E2E encryption, manual `/remember`, no sync, no AI | ✅ Locked |
| Companion tier scope | Adds sync + AI replies + weekly distillation + ambient retrieval + silent voice inference | ✅ Locked |
| Standard pricing | $7/month or $60/year | ✅ Locked |
| Founder rate | $5/month permanent for original waitlist cohort | ✅ Locked |
| Usage caps within paid tier | None | ✅ Locked |
| Trial-to-free transition | Frozen notebook, single-device journaling continues, AI stops | ✅ Locked |
| Pricing-page presence on marketing site | Linked from nav, not from hero | ✅ Locked |

## Why these tiers

The choice is structural, not stylistic. **AI calls and sync are the only features with non-trivial recurring operator cost.** Storage of encrypted blobs is fractions of a cent per user per year. The editor is one-time engineering investment. Encryption is on-device.

So the tier line is drawn around what costs money to serve:

- **Free:** Everything that's effectively free for us to provide forever.
- **Companion:** The features whose marginal cost matches the subscription.

This alignment means the free tier is *structurally sustainable* — it won't bite us at scale (see `costs-and-funding.md`). It also means the paid tier's price is honest: you're paying for the AI tokens and the sync infrastructure, not for software the operator could give away if it wanted to.

## Free tier — full specification

What a free user gets, forever, on a single device:

- Unlimited journal entries
- All 10 block types (paragraph, H2, bullet/numbered list, quote, divider, callout, prompt card, companion reply *(read-only — see below)*, `/remember`)
- Full slash-command menu
- Daily prompts (Tirea generates these client-side from a curated rotation, not via Bedrock — no AI cost)
- Manual `/remember` notebook (the user can mark things to remember; no AI distillation suggests them)
- Voice preferences as **explicit settings only** (length / mode / tone). No silent inference.
- End-to-end encryption with passkey or password unlock
- 24-word recovery phrase
- Encrypted export at any time

What a free user does **not** get:

- Cross-device sync (single device only)
- AI companion replies (the `/remember` block can still be inserted, but pressing "Ask companion" produces a polite note: *"Companion replies are part of Tirea + Companion."*)
- Weekly distillation (the notebook only contains items the user explicitly added)
- Ambient episodic retrieval (the AI doesn't read past entries because there is no AI)
- Silent voice inference (signals from button-clicks aren't aggregated)

Companion-tier blocks already in the editor still render — they're a permanent reminder of what's available without being a paywall popup.

## Companion tier — full specification

$7/month or $60/year (~$5/month). $5/month permanent for original waitlist cohort.

Adds to the free tier:

- **Sync across all your devices** via E2E encrypted Hocuspocus + REST. New devices added by QR or 6-digit code (existing pairing flow).
- **AI companion replies** — tap "Ask companion" inside any entry; Tirea (Claude via Bedrock) reflects in 2–4 sentences in your voice preferences.
- **Weekly distillation** — every Sunday evening (configurable), Tirea proposes 0–3 candidate notebook bullets from the week's entries. You approve, edit, or skip each in a dedicated review screen.
- **Ambient episodic retrieval** — when you ask the companion to reflect, relevant past entries are retrieved by on-device semantic search (vectors stay encrypted on your devices) and included as context.
- **Silent voice inference** — clicks on "Stay with this" / "Push back" / "Ask differently" feed into a free-form voice-notes string the AI reads at reply time. The user never sees a "Tirea is learning your style" notification — the inference is invisible by design.

No usage caps. A subscribed user never sees a counter, never thinks about cost mid-entry. The cap is the user's own cadence — gamification is brand-prohibited.

## COGS per active paid user

(Bedrock Claude Sonnet pricing: ~$3/M input, ~$15/M output.)

| Activity | Frequency / mo | Tokens per call | Monthly tokens | Monthly cost |
|---|---|---|---|---|
| Companion replies | ~30 (1/day) | ~3K in / 300 out | 90K in / 9K out | ~$0.41 |
| Weekly distillation | ~4 | ~10K in / 200 out | 40K in / 0.8K out | ~$0.13 |
| `/remember` polish | ~30 | ~500 in / 50 out | 15K in / 1.5K out | ~$0.07 |
| Embeddings | unlimited | — | — | $0 (on-device) |
| Storage + sync (amortized) | unlimited | — | — | ~$0.50 |
| **Total per user / month** | | | | **~$1.16** |

At Opus pricing (~$15/M input, ~$75/M output) the COGS per user is ~$5/month. Sonnet is the default model. Opus may be reserved for an explicit "deep reflection" mode in v2 if there's user demand.

**Margin at $7/month subscription:**
- Sonnet user: ~$5.84/month contribution margin
- Opus user (if v2 enables it): ~$2/month contribution margin

**Margin at $5/month founder rate:**
- Sonnet user: ~$3.84/month contribution margin
- Still positive — founder rate is a thank-you, not a loss leader.

## Annual pricing math

$60/year vs. $7/mo × 12 = $84/year. The annual discount is ~$24, or ~28%.

This is a meaningful discount but isn't shouted. The pricing page presents both prices side by side with no "Save 28%!" badge. If a user picks annual, they pay $60 once and don't see Tirea ask for money again for a year.

Why annual matters:
- Cash flow: $60 upfront beats $7/mo recurring for working capital.
- Retention: annual subscribers don't make a renewal decision until the year ends. They tend to stay longer.
- Brand fit: paying once and being left alone for a year matches "made slowly."

## Trial-to-free transition mechanics

The most fragile UX moment in the product. Mishandled, it tanks the brand.

### Day-by-day during the trial

- **Day 0 (first day after signup):** User sees the editor, starts writing. No mention of trial in the writing surface.
- **Day 1–74:** No notifications about the trial. The trial date is in Settings; the user can find it if they want it.
- **Day 75:** One email — *"Your Companion access continues through Friday, August 7."* Calm, informational, no urgency.
- **Day 88:** One email — *"Two days from now, your Companion access ends. Three options to choose from."* Three options laid out plainly.
- **Day 90:** Trial ends. The user wakes up to a single onboarding-style screen on next app open.

### The trial-end screen

Three options, equally weighted, no "Most popular" badge:

1. **Continue with Companion** — $5/mo founder rate (or $7/mo / $60/year for non-waitlist users post-launch). One tap. Sync + AI continue exactly as they were.
2. **Continue free** — keep journaling on this device. Sync stops. AI stops. The notebook freezes as it is.
3. **Export and leave** — encrypted export, then sign out. No questions.

The user can pick any option. They can change their mind later (free → paid in one tap; paid → free in one tap from settings).

### What "frozen notebook" means precisely

When a user transitions to free at trial-end:

- All journal entries remain on the device they're currently active on.
- Encrypted entries on other devices stay where they are but stop syncing — they become orphaned snapshots.
- The notebook (the ~30 bullets Tirea built about you) is preserved exactly as it was on the day the trial ended. It does not grow. It does not get pruned. It is not deleted.
- Voice preferences remain as explicit settings; the silent voice-notes string is preserved but no longer updated.
- Embeddings of past entries remain on-device (they were always on-device). Semantic search still works locally if needed for export, but the AI no longer queries them.

When a user later upgrades from free to Companion:
- The notebook resumes growing. Voice inference resumes. Sync re-establishes. The frozen state from trial-end is the starting point.

This is poetic in a way most products miss: **the notebook is a record of a particular phase of the user's life with Tirea.** If they come back, they pick up where they paused.

### Brand-voice copy for the transition screen

Header: *"Your Companion trial ends today."*

Body: *"You've written through 90 days. Tirea has come to know a little of you in that time. What happens next is your choice — and you can change it later."*

Three option cards:

- **"Continue with Companion"** — *"$5 a month. Sync stays on, the companion stays close, and the notebook keeps growing."*
- **"Continue free"** — *"Keep journaling on this device. The notebook stays exactly as it is. You can come back to a companion any time."*
- **"Export and leave"** — *"We'll hand you an encrypted copy of everything you've written. No questions."*

(See `marketing-copy.md` for variations and discussion.)

## Pricing-page presence on the marketing site

The marketing site has a **Pricing** link in the nav (currently anchor `#pricing`, will be wired to a real `/pricing` route once built). The landing-page hero does **not** lead with pricing — the brand-fit move is to lead with the journal and let pricing be available for users who explicitly look for it.

The pricing page itself is two cards, plain prose, no badges, no urgency.

## What's locked vs. open

### Locked
- ✅ Free tier scope (above)
- ✅ Companion tier scope (above)
- ✅ $7/month or $60/year standard pricing
- ✅ $5/month permanent founder rate for original waitlist cohort
- ✅ No usage caps within paid tier
- ✅ Trial-to-free transition with frozen notebook
- ✅ Three explicit options at trial-end (continue paid, continue free, export and leave)
- ✅ Encrypted export always available (not just trial-end)

### Open
- ⚠️ Whether Opus is offered as a paid power-user option in v2 ($15/mo "Deep" tier?) — out of scope for v1
- ⚠️ Whether annual pricing is paid via Stripe / RevenueCat / native App Store IAP when iOS launches — depends on platform decision
- ⚠️ Refund / cancellation policy — pro-rated? End-of-period? Full refund within 14 days? (Brand suggests generous; legal suggests careful.)

## Open questions that need user input later

1. **Is the founder rate offered to anyone who joined the waitlist before public launch, or only to users who joined before a specific date?** Affects messaging and qualification.
2. **Does someone who cancels and re-subscribes get the founder rate back?** Brand says probably yes. Operations says probably one-time.
3. **Is there a "pause subscription" option (e.g., for a month while traveling)?** Standard Notes does this. Adds complexity but is brand-fit.
