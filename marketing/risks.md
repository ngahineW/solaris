# Risks and mitigations

What can go wrong with Tirea's launch and the subscription model, and how to reduce or absorb each. Ordered by likelihood × impact.

Each risk has:
- **Likelihood** (low / medium / high) — based on industry priors and Tirea's specific architecture
- **Impact** (low / medium / high) — what happens if it materializes
- **Mitigation** — what we can do now or during the trial to reduce the risk
- **Detection signal** — what to watch for so we know it's happening

---

## 1. Low conversion rate at trial-end

**Likelihood:** Medium. **Impact:** High.

The dominant business risk. If <10% of trial users convert to paid, the model doesn't work — we've spent 3 months of Bedrock COGS per user with too few converting.

Industry priors:
- "No card required" trials typically convert 5–15% to paid.
- Trials that asked for a card upfront convert 30–60% (but have lower top-of-funnel).
- 3-month trials convert better than 14-day because of habit formation, but still in the 15–25% range realistically.

**Mitigation:**
- Make the Companion genuinely valuable, not just an AI sidekick. Voice memory + ambient retrieval are the differentiating features.
- Make the trial-end transition graceful. The "frozen notebook" + "continue free" path means users who don't convert aren't lost — they're potential future converts.
- The founder rate ($5/mo for waitlist cohort) is a 28% discount from standard pricing — material enough to convert someone on the fence.
- Wave-based invites mean we see the conversion rate from wave 1 before committing wave 4. If wave 1 converts at 5%, slow down.

**Detection signal:**
- Track conversion rate per wave. Wave 1 conversion is the leading indicator for waves 2–N.
- Watch for engagement drop-off in weeks 11–13 of the trial — if users disengage before trial-end, they won't convert.

**If it materializes:**
- Don't panic-discount. Brand damage from "50% off!" emails is permanent.
- Diagnose: are users not finding value, or finding value but unwilling to pay? Different problems, different fixes.
- Consider an extra free month for waitlist users who don't convert ("we're still figuring out our pacing — here's another month to decide").

---

## 2. Bedrock pricing or availability changes

**Likelihood:** Low–medium. **Impact:** Medium–high.

AWS could change Bedrock pricing, change model availability, or move models between inference profiles. Anthropic could deprecate or replace models we depend on (Sonnet 4.5, etc.).

**Mitigation:**
- The `LLMProvider` interface abstracts the provider. Swapping to direct Anthropic API or another provider is a one-day change.
- Pin model IDs explicitly (we already do — see `src/llm/bedrock.ts:18-22`).
- Track Anthropic + AWS announcements; prefer model versions that are clearly long-supported.
- Build prompt fixtures + eval cases so we can test new model versions before switching.

**Detection signal:**
- AWS price-change notifications.
- Anthropic deprecation notices.
- Sustained quality regression on our eval cases when a new model version drops.

**If it materializes:**
- Switch to a different model within the same provider (Sonnet → Haiku for COGS reduction; Sonnet → Opus for quality).
- Switch providers via the `LLMProvider` interface.
- Worst case: temporarily disable AI features for affected users with a clear comms message; not data loss.

---

## 3. Customer support cost grows faster than revenue

**Likelihood:** Medium. **Impact:** Medium.

Free users with no revenue still generate support tickets. Lost recovery phrases, can't unlock, app bugs, "where's my data?" If Tirea reaches 100K free users, even 1% support contact rate = 1,000 tickets/year. Even 0.5% is multiple FTE-equivalents at startup wages.

**Mitigation:**
- Self-service everything possible:
  - Recovery flow that walks the user through phrase verification end-to-end.
  - Clear, calm error states in the app — not "Error 0x4F". E.g., *"This entry didn't save. Your text is still here."*
  - Public help docs that handle the top-80% of issues.
- No general support email until product matures. Use a Discord / Discourse community for the long tail.
- Build telemetry only for the cases that *the user* would want telemetry on (e.g., "your data is safely backed up" — never "we noticed you opened the app 12 times today").

**Detection signal:**
- Support volume per 1K active users per month. Track from week 1.
- Recurring ticket categories — if 30% of tickets are about recovery, the recovery UX needs fixing, not more support staff.

**If it materializes:**
- Don't hire support — fix the product. Each recurring ticket category is a UX bug.
- Move to community support (Discord) for non-critical questions.
- Consider AI-assisted support replies (route through Bedrock with strict guardrails) only after exhausting product fixes.

---

## 4. Account abuse / scripted signups

**Likelihood:** Low. **Impact:** Low–medium.

Someone scripts thousands of free accounts to inflate user counts, harvest waitlist invite codes, or otherwise abuse the system.

**Mitigation:**
- Passkey-first registration is a strong gate — passkeys bind to physical hardware (or platform-synced keychains).
- Email rate-limiting if email is attached.
- IP rate-limiting at Cloudflare / Fly.io edge (free tier handles this).
- The free tier has no AI to abuse, no shared data to steal, no virality mechanic to game. The economic incentive for abuse is genuinely low.
- Waitlist invite codes are single-use with 7-day expiry.

**Detection signal:**
- Spike in account-creation rate per hour.
- Multiple accounts from same IP / autonomous system within minutes.
- Unredeemed-code expiry rate suddenly drops to ~0% (someone's burning through them efficiently).

**If it materializes:**
- Tighten rate limits.
- Require email + verification for signup (downgrade in privacy posture but only as last resort).
- Manual review of suspicious patterns; ban offending hardware fingerprints.

---

## 5. COGS exposure during trial outpaces funding

**Likelihood:** Medium during aggressive launch; low during slow launch. **Impact:** High if it happens.

You ramp up wave size based on growing waitlist, then realize 3 months in that you've committed to ~$10–35K of Bedrock spend before any conversion revenue lands.

**Mitigation:**
- Wave-based invites give explicit pacing control. Never commit to a larger wave than the next month's runway can absorb.
- Cloud credits (AWS Activate, Anthropic credits) offset a meaningful portion — apply for these before the first wave.
- Monitor monthly Bedrock spend + projected next-month spend in a weekly check-in; treat this as the primary financial dashboard during beta.
- If conversion rate from wave 1 is below expectations, hold wave 2 for a month while diagnosing. Don't power-through.

**Detection signal:**
- Bedrock monthly spend trending toward >50% of available runway.
- Conversion rate from prior waves below target.
- Cloud credit balance running low.

**If it materializes:**
- Pause new invitations immediately.
- Existing trial users keep their full 3 months — that's a brand promise.
- Use the pause to diagnose conversion or re-evaluate funding.

---

## 6. Brand drift under growth pressure

**Likelihood:** Medium–high once any growth metric exists. **Impact:** Medium.

The thing that makes Tirea distinct is its calm, anti-gamified voice. Under growth pressure, the temptation to add streaks, push notifications, "weekly insights" emails, or quasi-gamified UI is enormous. Every PM and growth-marketer instinct points there. The brand explicitly forbids it.

**Mitigation:**
- The brand SKILL.md has explicit "what to refuse" sections for these patterns.
- Review every new feature against the voice rules before shipping.
- Do not hire growth marketers without first ensuring they read and respect the brand. Many will not.
- Don't run A/B tests on copy that change voice register; only test mechanical things (button placement, etc.).

**Detection signal:**
- Anyone proposing streaks, badges, "weekly insights" dashboards, urgency copy, "X people joined today" social proof, exclamation marks in microcopy.
- New marketing copy that uses words like "boost", "supercharge", "unlock", "crush", "transform".
- Any feature where the user is rewarded for opening the app rather than for showing up to themselves.

**If it materializes:**
- Roll back. The brand is the moat — losing it is permanent.

---

## 7. Recovery phrase loss → user data loss

**Likelihood:** Medium for any individual user; low at the aggregate level (only matters if it's many users). **Impact:** High per affected user; brand-damage potential.

Users who lose both their password/passkey AND their 24-word recovery phrase have permanently inaccessible journals. By design — that's what E2E means.

**Mitigation:**
- Strong onboarding ceremony: phrase shown + 4-word verification + day-7 reinforcement.
- "Save your recovery phrase" reminders in settings if the phrase hasn't been confirmed within 14 days.
- Optional (in v2) "split recovery" — phrase split into 2-of-3 shares the user can store separately. Industry pattern from crypto wallets.
- Always-available encrypted export so users have a copy of their journal even if their account ever becomes inaccessible.
- Brand-true transparency: the privacy disclosures already say *"If you lose your password and your recovery phrase, your journal is gone. We can't restore it. This is a feature, not a bug."* Users were told.

**Detection signal:**
- Support tickets for "I lost my phrase and can't get in." Track volume.
- Survey question post-onboarding: *"Have you saved your recovery phrase somewhere?"* Track yes-rate.

**If it materializes (a single user):**
- Genuine empathy. Walk them through every recovery option (paired devices, encrypted exports they may have made).
- If truly unrecoverable: be honest, apologize, refund any subscription if applicable, offer to start them fresh with credit.

**If it materializes (many users at scale):**
- The recovery UX is failing. Fix it. Add the day-7 reinforcement, add the split-recovery feature, add export-on-major-events.

---

## 8. Single Bedrock region outage

**Likelihood:** Low–medium per year. **Impact:** Medium for the duration.

Bedrock has had region-specific outages historically. If Tirea is pinned to one region (us-east-1 or ap-southeast-2), a regional outage means companion replies stop globally.

**Mitigation:**
- Multi-region failover: pre-configure Bedrock in 2 regions, switch via the `LLMProvider` factory at runtime if primary fails.
- This is in the plan as a v2 enhancement; for v1 a single region is acceptable.
- Status banner in-app: *"Companion is taking a moment longer than usual."* Honest copy, no false promises.

**Detection signal:**
- Bedrock 5xx rate trending up.
- AWS health dashboard incident posts.

**If it materializes:**
- For short outages (<1 hour): show the status banner; users retry.
- For sustained outages: failover to direct Anthropic API via the abstracted provider interface.

---

## 9. AWS / Anthropic policy change

**Likelihood:** Low. **Impact:** Could be high.

Anthropic could change usage policies, content filtering, or API terms in ways that affect a journaling app where users sometimes write difficult things (grief, mental health, conflict). A reflexive moderation policy could refuse to reflect on entries it shouldn't refuse.

**Mitigation:**
- Pre-launch: read the latest Anthropic + AWS Bedrock acceptable-use policies in detail and confirm Tirea's use case is allowed.
- Build prompt context that explicitly contextualizes Tirea as a journaling product — not a roleplay system, not a coaching tool.
- Have eval cases that test sensitive-topic entries (grief, self-doubt, hard relationships) and confirm the model responds in Tirea's voice without refusing.
- Stay informed via Anthropic developer forum + AWS service announcements.

**Detection signal:**
- AUP changes published.
- Refusals on previously-working eval cases.

**If it materializes:**
- Switch provider (back to OpenAI / a competitive model) via the abstracted interface.
- If no provider supports the use case at all: revisit the product positioning. Unlikely but worth knowing.

---

## 10. Founder burnout / single-point-of-failure

**Likelihood:** High over a 3+ year horizon for solo founders. **Impact:** Existential.

You're the only person who knows the system. If you burn out, get sick, or lose interest, Tirea has no backup. This isn't pessimism — it's the dominant failure mode for solo founder products.

**Mitigation:**
- Document the architecture (you've done this — the plan file is comprehensive).
- Document the brand (the design system already does this — the SKILL.md is the canonical reference).
- Maintain a "key person" plan — what happens if you can't continue. Even informal: "if I'm out for >30 days, here's how to put Tirea in a maintenance mode that preserves user data."
- For paid users: the privacy contract requires that even in a wind-down, encrypted journals can be exported. Build this into the architecture (export endpoint always works).
- Personal: protect time. The brand is *"made slowly"* — make it slowly. Don't burn yourself out for a product whose entire premise is calm.

**Detection signal:**
- Personal — energy levels, sustainability, joy in the work. If those drop, the product is heading toward trouble.

**If it materializes:**
- Hand-off plan. Whether that's open-sourcing the codebase, transferring to a co-founder, or graceful wind-down — the user's data must be preserved either way.

---

## Summary table

| # | Risk | Likelihood | Impact | Detect by |
|---|---|---|---|---|
| 1 | Low conversion at trial-end | Medium | High | Per-wave conversion rate |
| 2 | Bedrock pricing / availability change | Low–med | Medium–high | AWS/Anthropic announcements |
| 3 | Customer support cost growth | Medium | Medium | Tickets per 1K users / mo |
| 4 | Account abuse | Low | Low–med | Account-creation rate spikes |
| 5 | COGS outpaces funding | Medium (aggressive); low (slow) | High | Bedrock spend vs. runway |
| 6 | Brand drift under growth | Medium–high | Medium | Copy + feature reviews |
| 7 | Recovery phrase loss | Medium per-user | High per-user | Recovery support tickets |
| 8 | Bedrock region outage | Low–med | Medium | Bedrock 5xx rate |
| 9 | AWS / Anthropic policy change | Low | Could be high | AUP changes, refusal rate |
| 10 | Founder burnout | High over 3yr | Existential | Personal honesty |
