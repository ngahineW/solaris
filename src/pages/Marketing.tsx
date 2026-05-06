import { Link } from 'react-router-dom';
import { Target, Sparkles } from 'lucide-react';
import Star from '../components/Star';

export default function Marketing() {
  return (
    <div style={{ background: 'var(--bg-1)', color: 'var(--fg-1)', minHeight: '100vh' }}>
      <nav style={{
        position: 'sticky', top: 0, zIndex: 10,
        padding: '18px 56px',
        display: 'flex', alignItems: 'center', gap: 24,
        backdropFilter: 'blur(20px) saturate(140%)',
        WebkitBackdropFilter: 'blur(20px) saturate(140%)',
        background: 'oklch(0.18 0.02 270 / 0.7)',
        borderBottom: '1px solid var(--border)',
      }}>
        <Link to="/" style={{
          display: 'flex', alignItems: 'center', gap: 10,
          fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 500,
          letterSpacing: '-0.01em', textDecoration: 'none', color: 'var(--fg-1)',
        }}>
          <Star size={22} lit />
          <span>Tirea</span>
        </Link>
        <NavLink to="#how">How it works</NavLink>
        <NavLink to="#method">Method</NavLink>
        <NavLink to="#pricing">Pricing</NavLink>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 12, alignItems: 'center' }}>
          <NavLink to="/app">Sign in</NavLink>
          <Link to="/onboarding" style={primaryCta('8px 16px', 14)}>Begin</Link>
        </div>
      </nav>

      <section style={{ padding: '120px 32px 96px', textAlign: 'center' }}>
        <div style={{
          fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: 'var(--accent-star)',
          display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 28,
        }}>
          <Star size={12} />
          A self-development journal
        </div>
        <h1 style={{
          fontFamily: 'var(--font-display)', fontSize: 'clamp(56px, 8vw, 92px)',
          lineHeight: 1.04, letterSpacing: '-0.025em', fontWeight: 400,
          maxWidth: 880, margin: '0 auto',
          fontVariationSettings: '"opsz" 144',
        }}>
          A north star<br /><em style={{ color: 'var(--fg-2)' }}>for inner work.</em>
        </h1>
        <p style={{
          fontFamily: 'var(--font-body)', fontSize: 21, lineHeight: 1.5,
          color: 'var(--fg-2)', maxWidth: 580, margin: '28px auto 36px',
        }}>
          A private space to set goals, lay out the steps, track milestones, brainstorm freely,
          and reflect with a companion that's actually listening.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <Link to="/onboarding" style={primaryCta()}>Start free</Link>
          <button style={ghostCta()}>Read the method</button>
        </div>
      </section>

      <section style={{ padding: '80px 32px', borderTop: '1px solid var(--border)' }}>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32,
          maxWidth: 980, margin: '0 auto',
        }}>
          <Value
            mark={<Star size={20} />}
            title="One prompt, daily."
            body="No empty page. Tirea asks one thing. You answer in your own time, in your own words."
          />
          <Value
            mark={<Target size={20} strokeWidth={1.5} />}
            title="Goals with a shape."
            body="Outline the steps. Track the milestones. Notice what's holding the habit and what's not."
          />
          <Value
            mark={<Sparkles size={20} strokeWidth={1.5} />}
            title="A companion, not a coach."
            body="Tirea reflects what it hears. You set the tone. It never tells you what you should be doing."
          />
        </div>
      </section>

      <section style={{
        padding: '96px 32px',
        borderTop: '1px solid var(--border)',
        background: 'var(--surface-1)',
        boxShadow: 'var(--inset-highlight)',
      }}>
        <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 32 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            color: 'var(--accent-star)',
            fontFamily: 'var(--font-mono)', fontSize: 11,
            letterSpacing: '0.08em', textTransform: 'uppercase',
          }}>
            <Star size={12} lit />
            Private by design
          </div>
          <h2 style={{
            fontFamily: 'var(--font-display)', fontSize: 'clamp(34px, 5vw, 52px)',
            fontWeight: 400, letterSpacing: '-0.02em', lineHeight: 1.1,
            margin: 0, fontVariationSettings: '"opsz" 96',
          }}>
            Tirea can't read <em style={{ color: 'var(--fg-2)' }}>what you write.</em>
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            <PrivacyLine
              text="Encrypted on your device before it ever leaves. The key is yours, not ours — even we can't decrypt your journal."
            />
            <PrivacyLine
              text="AI replies pass through one moment at a time. Nothing is stored after, no model is trained on what you wrote."
            />
            <PrivacyLine
              text="Tirea learns from you, for you. What it remembers about your life stays in your account — never pooled, never shared, never sold."
            />
            <PrivacyLine
              text="No tracking, no analytics, no ads. Email is optional. We don't sell your data."
              last
            />
          </div>
        </div>
      </section>

      <section style={{ padding: '100px 32px', textAlign: 'center', borderTop: '1px solid var(--border)' }}>
        <p style={{
          fontFamily: 'var(--font-body)', fontStyle: 'italic',
          fontSize: 30, lineHeight: 1.4, color: 'var(--fg-1)',
          maxWidth: 720, margin: '0 auto',
        }}>
          "I open Tirea before my email. It's the only thing on my phone that asks me a real question."
        </p>
        <div style={{
          fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
          textTransform: 'uppercase', color: 'var(--fg-3)', marginTop: 24,
        }}>
          Wren · using Tirea for 8 months
        </div>
      </section>

      <footer style={{
        padding: '60px 32px 80px', borderTop: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        maxWidth: 980, margin: '0 auto',
        color: 'var(--fg-3)', fontFamily: 'var(--font-mono)', fontSize: 12, letterSpacing: '0.04em',
      }}>
        <span>© 2026 Tirea</span>
        <div style={{ display: 'flex', gap: 24 }}>
          <Link to="/mobile" style={{ color: 'var(--fg-3)', textDecoration: 'none' }}>Mobile preview</Link>
          <Link to="/app" style={{ color: 'var(--fg-3)', textDecoration: 'none' }}>Open app</Link>
          <span>Made slowly.</span>
        </div>
      </footer>
    </div>
  );
}

function NavLink({ to, children }: { to: string; children: React.ReactNode }) {
  const internal = to.startsWith('/');
  const sx: React.CSSProperties = {
    color: 'var(--fg-2)', textDecoration: 'none',
    fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 500,
  };
  return internal ? <Link to={to} style={sx}>{children}</Link> : <a href={to} style={sx}>{children}</a>;
}

function Value({ mark, title, body }: { mark: React.ReactNode; title: string; body: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <span style={{ color: 'var(--accent-star)' }}>{mark}</span>
      <h3 style={{
        fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 500,
        letterSpacing: '-0.01em', margin: 0,
      }}>{title}</h3>
      <p style={{ color: 'var(--fg-2)', fontSize: 16, lineHeight: 1.55, margin: 0 }}>{body}</p>
    </div>
  );
}

function PrivacyLine({ text, last }: { text: string; last?: boolean }) {
  return (
    <div style={{
      padding: '20px 0',
      borderBottom: last ? '0' : '1px solid var(--border)',
      fontFamily: 'var(--font-body)', fontSize: 18, lineHeight: 1.55,
      color: 'var(--fg-1)',
    }}>
      {text}
    </div>
  );
}

function primaryCta(padding = '13px 24px', fontSize = 15): React.CSSProperties {
  return {
    background: 'var(--fg-1)', color: 'var(--bg-1)',
    padding, borderRadius: 12,
    fontFamily: 'var(--font-display)', fontSize, fontWeight: 500, letterSpacing: '-0.005em',
    cursor: 'pointer', border: 0, textDecoration: 'none',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  };
}
function ghostCta(): React.CSSProperties {
  return {
    background: 'transparent', color: 'var(--fg-2)',
    padding: '13px 24px', borderRadius: 12,
    fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 500,
    border: '1px solid var(--border-strong)', cursor: 'pointer',
  };
}
