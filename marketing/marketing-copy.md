# Marketing copy

The actual user-facing copy for Tirea's marketing surfaces — both what's currently shipping and what's drafted for upcoming surfaces (waitlist landing, pricing page, trial-end transition).

All copy follows the brand voice rules (extracted from the Tirea Design System SKILL.md):
- **Sentence-case** for all UI copy.
- **No emoji.** No exclamation marks.
- **You, not we.** Second-person, present-tense.
- **Periods optional in microcopy** (≤6 words).
- **Tags & chips:** lowercase only.
- **AI replies open with** quiet observational openers — *"A few things stood out —"* — never *"Great entry!"* or *"Here's what I noticed:"*.
- **No exclamation marks** anywhere. The strongest punctuation is the em-dash.
- **No streak fires, no confetti, no badges.**
- **Specific over abstract** — *"Three days since you last wrote"* beats *"It's been a while."*

This document doesn't apply those rules to itself (this is internal strategy). It applies them to every snippet shown in monospace below.

---

## Currently shipping — Marketing landing page

Source: `src/pages/Marketing.tsx`

### Hero

**Eyebrow:**
```
A self-development journal
```

**Headline:**
```
A north star
for inner work.
```
(With "for inner work." in italics, fg-2.)

**Lede:**
```
A private space to set goals, lay out the steps, track milestones, brainstorm freely,
and reflect with a companion that's actually listening.
```

**CTAs:**
- Primary: `Start free`
- Ghost: `Read the method`

### Values section (3-column)

**Value 1:**
```
One prompt, daily.

No empty page. Tirea asks one thing. You answer in your own time, in your own words.
```

**Value 2:**
```
Goals with a shape.

Outline the steps. Track the milestones. Notice what's holding the habit and what's not.
```

**Value 3:**
```
A companion, not a coach.

Tirea reflects what it hears. You set the tone. It never tells you what you should be doing.
```

### Privacy section ("Private by design")

**Eyebrow:**
```
★ Private by design
```

**Headline:**
```
Tirea can't read what you write.
```
(With "what you write." in italics, fg-2.)

**Four privacy lines** (hairline-divided):

1. *Encrypted on your device before it ever leaves. The key is yours, not ours — even we can't decrypt your journal.*
2. *AI replies pass through one moment at a time. Nothing is stored after, no model is trained on what you wrote.*
3. *Tirea learns from you, for you. What it remembers about your life stays in your account — never pooled, never shared, never sold.*
4. *No tracking, no analytics, no ads. Email is optional. We don't sell your data.*

### Testimonial

```
"I open Tirea before my email. It's the only thing on my phone that asks me a real question."

Wren · using Tirea for 8 months
```

### Footer
```
© 2026 Tirea
Mobile preview · Open app · Made slowly.
```

---

## Hero copy variants (for testing or refinement)

Variant A — current:
> A north star for inner work.

Variant B — more concrete:
> A quieter place to think.

Variant C — more emotional:
> Notice what's quietly taking up space.

Variant D — more product-led:
> A journal that remembers you, privately.

Variant E — identity-led:
> The journal for people who want to be seen, not measured.

Recommendation: stick with A. It's already poetic enough that variants risk losing the editorial register.

---

## Lede copy variants

Variant A — current:
> A private space to set goals, lay out the steps, track milestones, brainstorm freely, and reflect with a companion that's actually listening.

Variant B — privacy-led:
> Encrypted, private, yours. Tirea is a journal with a companion that learns you over weeks — and only you, no one else.

Variant C — voice-led:
> A space to write. Tirea reads what you wrote and reflects in your voice, not its own. It remembers the things that matter to you.

Variant D — product-led:
> One prompt a day. Encrypted entries. A companion that's actually listening — and only listening to you.

Recommendation: A is fine. If you want to push privacy harder, swap to D.

---

## Waitlist landing page (pre-launch)

Replace the current hero CTAs with email capture. Keep the rest of the marketing page intact below.

**Hero (replaces "A self-development journal" eyebrow + CTAs):**

```
Tirea is opening to a small group of writers in [month].

Share your email if you'd like to be on the list.

[email field]
[Join the waitlist →]
```

**No "300 spots remaining" copy. No countdown. No "Get early access!" urgency.**

**Confirmation after submit:**
```
You're on the list.

Tirea opens slowly. We'll write to you when it's your turn.

In the meantime, you can read the method or come back to wait quietly.
```

**Optional qualifier field** (user can skip):
```
What kind of journaling are you hoping for?

[ free text, optional ]
```

---

## Pricing page

When built, two-card layout. No "Most Popular" badge. Annual price quietly underneath monthly.

### Free card

```
Tirea

Unlimited journaling on this device.
The full editor, all blocks, full encryption.
A notebook that you build, by hand.

$0 / forever

Begin →
```

### Companion card

```
Tirea + Companion

Everything in Tirea, plus:
A companion that reflects with you, weekly.
A notebook that grows with you.
Sync across all your devices.

$7 / month
or $60 / year — six months for free

Begin with a 3-month trial →
```

(For the founder cohort — the original waitlist users — the price shown is $5 / month or $48 / year, with a small *"Founder rate, kept for as long as you have it."* line.)

**Below the cards, a single calm line:**
```
You can move between Tirea and Tirea + Companion any time. Your journal stays yours either way.
```

---

## In-app: settings status indicator (during trial)

Subtle, informational, never urgent.

```
Companion access through Friday, August 7.
After that, you can keep journaling on this device for free, or continue with Tirea + Companion for $5/month.
```

That's it. No "X days remaining" countdown. No "Upgrade now" button — there's a separate, quieter `Settings → Account → Manage subscription` path.

---

## In-app: day-75 reminder email

Subject:
```
Two weeks left in your Companion trial
```

Body:
```
Wren,

Your Companion access continues through Friday, August 7.

You don't have to do anything yet. We're sending this so the date is in your inbox if you want to set it aside.

The companion, the weekly distillation, and the cross-device sync stay on through then.

— Tirea
```

---

## In-app: day-88 reminder email

Subject:
```
Friday, August 7 — your Companion trial
```

Body:
```
Wren,

Two days from now, your Companion access ends.

You have three ways to continue:

— Continue with Companion. $5 a month for as long as you have it (your founder rate). Sync stays on, the companion stays close, the notebook keeps growing.

— Continue free. Keep journaling on this device. The notebook stays exactly as it is. You can come back to a companion any time.

— Export and leave. We hand you an encrypted copy of everything you've written. No questions.

You can decide on the day. You can change your mind later.

— Tirea
```

---

## In-app: trial-end screen

Shown on next app open after trial expires.

**Header:**
```
Your Companion trial ends today.
```

**Body:**
```
You've written through 90 days. Tirea has come to know a little of you in that time. What happens next is your choice — and you can change it later.
```

**Three option cards** (equal weight, no "Most Popular" badge):

**Card 1: Continue with Companion**
```
$5 a month.
Sync stays on, the companion stays close, and the notebook keeps growing.

[ Continue → ]
```

**Card 2: Continue free**
```
Free, on this device.
Keep journaling. The notebook stays exactly as it is. You can come back to a companion any time.

[ Continue free → ]
```

**Card 3: Export and leave**
```
Take your journal with you.
We'll hand you an encrypted copy of everything you've written. No questions.

[ Export → ]
```

---

## Founder rate copy (for original waitlist cohort)

Wherever the price is shown to a founder-cohort user, the line directly underneath the price is:

```
Founder rate. Kept for as long as you have it.
```

That's it. No "exclusive!" copy. No "celebrate the early days!" copy. The brand-voice version is calm.

**On the trial-end screen for founders:**
```
Your founder rate is $5 a month. As an early member of the waitlist, that's yours for as long as you have it.
```

---

## Voice rules for marketing copy specifically

Extending the Tirea Design System voice rules with marketing-context refinements:

**Avoid these marketing patterns:**
- "Get early access" / "Join the inner circle" — exclusionary, urgency.
- "Boost your", "Unlock your", "Transform your" — productivity-tool register.
- "AI-powered" — vague and tired.
- "Limited time", "Last chance", "Don't miss out" — urgency tactics.
- "Built for", "Designed for", "Made for" — overused identity claims.
- "Privacy-first", "Privacy-focused" — the brand backs claims with specifics, not adjectives.

**Prefer these patterns:**
- Name the specific feature: *"Encrypted on your device"* over *"Privacy-first."*
- Show the moment: *"You write. Tirea remembers. No one else can read it."* over *"Total privacy."*
- Trust restraint: *"You can come back any time."* over *"Try it free!"*
- Warm without selling: *"Tirea opens slowly."* over *"Get started today!"*

---

## What's locked vs. open

### Locked (currently shipping)
- ✅ Marketing hero (eyebrow / headline / lede / CTAs)
- ✅ Three values cards
- ✅ Privacy section ("Private by design") with four hairline-divided lines
- ✅ Testimonial
- ✅ Footer

### Drafted, ready to ship when corresponding feature lands
- 📝 Waitlist landing variant (pre-launch)
- 📝 Pricing page (free + Companion two-card layout)
- 📝 In-app trial countdown copy
- 📝 Day-75 + day-88 reminder emails
- 📝 Trial-end transition screen
- 📝 Founder rate copy

### Open (decide before public launch)
- ⚠️ Whether to keep "Read the method" as a CTA (currently inert) or remove it until the method page is real
- ⚠️ Whether to add a single-line privacy claim *above* the hero ("Encrypted, private, yours.") to prime the message before the hero
- ⚠️ Confirmation message tone after waitlist signup — currently calm; could be warmer
