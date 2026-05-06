# Marketing

Internal strategy documents for Tirea's launch — how it opens to users, what it costs to run, what users pay, what could go wrong, and what makes Tirea genuinely defensible against the competition.

These are working documents. Decisions here drive product decisions in `src/`, infrastructure decisions in `server/` + `fly.toml` + `wrangler.toml`, and copy that ships in `src/pages/Marketing.tsx`. Update them as decisions evolve.

---

## Files

| File | What's in it |
|---|---|
| [`launch-plan.md`](./launch-plan.md) | Phased launch model: waitlist → wave-based beta with 3-month trial → public launch. Wave-size options, week-by-week timeline, conversion-event mechanics. |
| [`pricing.md`](./pricing.md) | Free + Companion subscription model, $7/mo or $60/yr standard, $5/mo founder rate. COGS math per active paid user. Trial-to-free transition mechanics with the "frozen notebook" concept. |
| [`costs-and-funding.md`](./costs-and-funding.md) | Operational costs at scale, free-tier sustainability analysis, cloud credits to apply for, funding options ranked by fit (bootstrap, pre-sale lifetime, accelerators, angel, grants), recommended sequence. |
| [`risks.md`](./risks.md) | Ten ranked risks with likelihood, impact, mitigation, and detection signals. Conversion is risk #1; founder burnout is risk #10 but existential. |
| [`competitive-positioning.md`](./competitive-positioning.md) | Where Tirea sits against Day One, Standard Notes, Co-Star, Reflectly, Notion AI, Bear/Obsidian, Stoic. What's defensible (architecture + voice) and what's not (the editor, the encryption tech). |
| [`marketing-copy.md`](./marketing-copy.md) | Currently-shipping marketing copy + drafts for waitlist landing, pricing page, in-app trial countdown, day-75 / day-88 emails, trial-end transition screen. Voice rules for marketing context. |

---

## Locked decisions (top-level)

These are the structural commitments that shape everything else. If any of these change, multiple files in this folder need updating.

- ✅ **Launch shape:** Waitlist → wave-based 3-month-trial beta → public launch.
- ✅ **Trial scope:** Full Companion access (sync + AI + memory) for 3 months, no card required.
- ✅ **Trial-end options:** Continue paid / continue free / export and leave.
- ✅ **Pricing:** Free single-device + Companion at $7/month or $60/year.
- ✅ **Founder rate:** $5/month permanent for original waitlist cohort.
- ✅ **Free tier scope:** Single device, full editor, full E2E encryption, manual `/remember`. No sync, no AI.
- ✅ **No usage caps within paid tier.**
- ✅ **No urgency tactics in marketing copy.** No streaks, no countdowns, no "limited time."
- ✅ **AI provider:** AWS Bedrock (Claude Sonnet, abstracted behind `LLMProvider`).

---

## Open questions (need user input or external signal)

These block specific build steps but are decidable as you go.

- ⚠️ **Wave size during beta:** Slow (50/wk, ~$5–10K total budget), Moderate (200/wk, ~$15–18K), or Aggressive (500/wk, ~$40–45K). Depends on funding choice.
- ⚠️ **Funding path:** Bootstrap, pre-sale lifetime, angel round, accelerator, or grant-led. Depends on personal runway and risk tolerance.
- ⚠️ **Public-launch trigger:** Waitlist exhaustion or a fixed date.
- ⚠️ **Email service provider:** Buttondown, Resend, or self-hosted SES.
- ⚠️ **Founder rate qualification:** Anyone on the waitlist before public launch, or only signups before a specific date.
- ⚠️ **Whether to ship a referral mechanic** (skip-the-line invites for friends). Brand-fit vs. gamification risk.
- ⚠️ **Whether to introduce Opus as a v2 "Deep" tier** ($15/mo for the high-end model). Out of scope for v1.

---

## How this folder relates to the rest of the project

The marketing strategy here is *downstream* of the architecture decisions in `~/.claude/plans/proud-dreaming-owl.md` (the implementation plan) and *upstream* of the user-facing surfaces in `src/`.

When something in this folder changes:

- **Pricing changes** → update the pricing page when built (currently `#pricing` anchor in `src/pages/Marketing.tsx`).
- **Trial mechanics change** → update onboarding, settings status indicator, trial-end screen.
- **Privacy promises change** → update the four privacy lines in `src/pages/Marketing.tsx` and the privacy disclosures section in the plan.
- **Brand voice rules change** → update the SKILL.md in the design system bundle (out of repo) AND `marketing-copy.md` here.

When something in this folder is *open*, expect product features that depend on it to be partially specced. The waitlist landing page can't ship until wave-size is locked. The pricing page can't ship until founder-rate qualification is locked.

---

## Working with these documents

- **They are not eternal.** Decisions here may change as the waitlist signal arrives, as conversion data lands, as funding crystallizes. When you change a decision, also update the "Locked" / "Open" markers in the affected file.
- **They are honest.** Each file names what's a guess, what's industry prior, and what's a Tirea-specific commitment. Don't let any document drift into pure aspiration.
- **They reference code, not just intent.** When `src/pages/Marketing.tsx` changes the privacy section, the snippet in `marketing-copy.md` should be updated to match. The two are paired.

---

## Recommended reading order

If you're returning to this folder cold and want to re-orient quickly:

1. This README first.
2. `launch-plan.md` — the shape of how Tirea opens to users.
3. `pricing.md` — what users pay and what they get.
4. `costs-and-funding.md` — what it costs us and how we pay for it.
5. `risks.md` — what could break this.
6. `competitive-positioning.md` — why Tirea wins or doesn't.
7. `marketing-copy.md` — the actual words for the shipping surfaces.

For someone joining the project, these docs in order convey the launch strategy in roughly an hour of reading.
