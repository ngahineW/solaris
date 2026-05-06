import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Star from '../components/Star';
import {
  isPasskeySupported,
  RecoveryCeremony,
  PASSWORD_POLICY,
  checkPassword,
} from '../auth';
import { generateSalt } from '../crypto';

type Intent = 'untangle' | 'goal' | 'rest' | 'discover';

const intents: { id: Intent; t: string; s: string }[] = [
  { id: 'untangle', t: 'To untangle what I think', s: "I want to make sense of the swirl." },
  { id: 'goal', t: 'To work toward something', s: "I have a goal and want to keep showing up." },
  { id: 'rest', t: 'To slow down', s: "I want a quiet place that's mine." },
  { id: 'discover', t: "I'm not sure yet", s: "Let's see what comes up." },
];

const STEP_COUNT = 5;

export default function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [intent, setIntent] = useState<Intent>('untangle');

  // Step 3: unlock setup
  const passkeyAvailable = useMemo(
    () => (typeof window !== 'undefined' ? isPasskeySupported() : false),
    []
  );
  const [authMode, setAuthMode] = useState<'passkey' | 'password'>(
    passkeyAvailable ? 'passkey' : 'password'
  );
  const [password, setPassword] = useState('');
  const [authReady, setAuthReady] = useState(false);

  // Step 4: recovery ceremony
  const [ceremony] = useState(() => new RecoveryCeremony());
  const [phrase, setPhrase] = useState<string[] | null>(null);
  const [verifyIndices, setVerifyIndices] = useState<number[]>([]);
  const [verifyValues, setVerifyValues] = useState<string[]>(['', '', '', '']);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [recoveryAcked, setRecoveryAcked] = useState(false);

  function showPhrase() {
    const p = ceremony.show();
    setPhrase(p.words);
    const { indices } = ceremony.startVerification(4);
    setVerifyIndices(indices);
    setVerifyValues(['', '', '', '']);
    setVerifyError(null);
  }

  function submitVerification() {
    const ok = ceremony.verify(verifyValues);
    if (!ok) {
      setVerifyError("Those don't match — check the words exactly as shown.");
      return;
    }
    setVerifyError(null);
    setRecoveryAcked(true);
  }

  function setupUnlock() {
    if (authMode === 'password') {
      const result = checkPassword(password);
      if (!result.ok) return;
    }
    // Provision: generate the salt and persist it (the master key
    // derivation happens here in the real flow; we keep it minimal in
    // the scaffold). Real flow: derive master key, encrypt + store
    // an empty initial DB, register passkey with the server.
    const salt = generateSalt();
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('tirea-salt', btoa(String.fromCharCode(...salt)));
      window.sessionStorage.setItem('tirea-name', name);
      window.sessionStorage.setItem('tirea-intent', intent);
      window.sessionStorage.setItem('tirea-auth-mode', authMode);
    }
    setAuthReady(true);
  }

  function next() {
    if (step === 2 && !authReady) {
      setupUnlock();
      return;
    }
    if (step === 3 && !recoveryAcked) return;
    if (step === STEP_COUNT - 1) {
      navigate('/app');
      return;
    }
    setStep((s) => s + 1);
    if (step + 1 === 3 && !phrase) showPhrase();
  }

  const canContinue =
    (step === 0 && name.trim().length > 0) ||
    step === 1 ||
    (step === 2 &&
      (authMode === 'passkey' || (authMode === 'password' && checkPassword(password).ok))) ||
    (step === 3 && recoveryAcked) ||
    step === 4;

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg-1)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40,
    }}>
      <div className="fade-in" key={step} style={{
        width: '100%', maxWidth: 560, padding: '56px 48px',
        borderRadius: 24, background: 'var(--surface-1)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--inset-highlight-strong)',
        display: 'flex', flexDirection: 'column', gap: 28,
      }}>
        <div style={brandRow}>
          <Star size={12} lit />
          Tirea
        </div>
        <span style={{
          fontFamily: 'var(--font-mono)', fontSize: 11,
          color: 'var(--fg-3)', letterSpacing: '0.06em',
        }}>Step {step + 1} of {STEP_COUNT}</span>

        {step === 0 && (
          <>
            <h1 style={titleStyle}>Welcome to <em style={{ color: 'var(--fg-2)' }}>Tirea.</em></h1>
            <p style={subStyle}>Before we begin — what do you want to be called here? You can change this any time.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={labelStyle}>Your name</span>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Wren"
                style={{
                  background: 'transparent', border: 0,
                  borderBottom: '1px solid var(--border)',
                  padding: '8px 2px', color: 'var(--fg-1)',
                  fontFamily: 'var(--font-body)', fontSize: 22, outline: 0,
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--accent-star)')}
                onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
              />
            </div>
            <div style={privacyNoteStyle}>
              <Star size={11} lit />
              <span>
                Tirea is private by design. Your journal is encrypted on this device before it leaves —
                even we can't read what you write.
              </span>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 style={titleStyle}>Why are you here?</h1>
            <p style={subStyle}>There's no wrong answer. Tirea will adjust the kind of prompts it asks.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {intents.map((o) => {
                const active = intent === o.id;
                return (
                  <button
                    key={o.id}
                    onClick={() => setIntent(o.id)}
                    style={{
                      padding: '14px 18px', borderRadius: 12,
                      background: active ? 'var(--accent-star-soft)' : 'transparent',
                      border: `1px solid ${active ? 'var(--accent-star-ring)' : 'var(--border)'}`,
                      color: active ? 'var(--accent-star)' : 'var(--fg-1)',
                      fontFamily: 'var(--font-display)', fontSize: 16, cursor: 'pointer',
                      textAlign: 'left', transition: 'all 220ms var(--ease-out)',
                    }}
                  >
                    {o.t}
                    <small style={{
                      display: 'block', marginTop: 4,
                      color: active ? 'var(--fg-2)' : 'var(--fg-3)',
                      fontFamily: 'var(--font-body)', fontSize: 14, fontStyle: 'italic',
                    }}>{o.s}</small>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 style={titleStyle}>Set up unlock.</h1>
            <p style={subStyle}>
              {passkeyAvailable
                ? "Your face or fingerprint unlocks the key that decrypts your journal. The key lives on this device — we never see a copy of it."
                : "We'll use a password — your phone or browser doesn't yet support passkeys. Your password becomes the key that decrypts your journal. We never store it."}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {passkeyAvailable && (
                <button
                  onClick={() => setAuthMode('passkey')}
                  style={{
                    padding: '14px 18px', borderRadius: 12,
                    background: authMode === 'passkey' ? 'var(--accent-star-soft)' : 'transparent',
                    border: `1px solid ${authMode === 'passkey' ? 'var(--accent-star-ring)' : 'var(--border)'}`,
                    color: authMode === 'passkey' ? 'var(--accent-star)' : 'var(--fg-1)',
                    fontFamily: 'var(--font-display)', fontSize: 16, cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  Use a passkey (recommended)
                  <small style={{ display: 'block', marginTop: 4, color: 'var(--fg-3)', fontFamily: 'var(--font-body)', fontSize: 14, fontStyle: 'italic' }}>
                    FaceID, TouchID, or Windows Hello.
                  </small>
                </button>
              )}
              <button
                onClick={() => setAuthMode('password')}
                style={{
                  padding: '14px 18px', borderRadius: 12,
                  background: authMode === 'password' ? 'var(--accent-star-soft)' : 'transparent',
                  border: `1px solid ${authMode === 'password' ? 'var(--accent-star-ring)' : 'var(--border)'}`,
                  color: authMode === 'password' ? 'var(--accent-star)' : 'var(--fg-1)',
                  fontFamily: 'var(--font-display)', fontSize: 16, cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                Use a password
                <small style={{ display: 'block', marginTop: 4, color: 'var(--fg-3)', fontFamily: 'var(--font-body)', fontSize: 14, fontStyle: 'italic' }}>
                  At least {PASSWORD_POLICY.minLength} characters.
                </small>
              </button>
              {authMode === 'password' && (
                <input
                  type="password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Choose a password"
                  style={{
                    background: 'transparent', border: 0,
                    borderBottom: '1px solid var(--border)',
                    padding: '8px 2px', color: 'var(--fg-1)',
                    fontFamily: 'var(--font-body)', fontSize: 18, outline: 0, marginTop: 8,
                  }}
                />
              )}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 style={titleStyle}>Save your recovery phrase.</h1>
            <p style={subStyle}>
              This is the only way back if you lose your devices and forget your password.
              Save it somewhere only you can reach. We can't show it to you again.
            </p>
            {phrase && (
              <div style={{
                padding: 18, borderRadius: 12,
                background: 'var(--bg-1)', border: '1px solid var(--border)',
                display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8,
              }}>
                {phrase.map((w, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'baseline', gap: 8,
                    padding: '6px 10px', borderRadius: 6,
                    background: 'var(--surface-1)',
                    fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--fg-1)',
                  }}>
                    <span style={{ color: 'var(--fg-4)', minWidth: 18 }}>{i + 1}</span>
                    {w}
                  </div>
                ))}
              </div>
            )}
            {!recoveryAcked && phrase && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={labelStyle}>Now type back the words at these positions</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                  {verifyIndices.map((idx, i) => (
                    <label key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={{ ...labelStyle, color: 'var(--fg-3)' }}>Word {idx + 1}</span>
                      <input
                        value={verifyValues[i]}
                        onChange={(e) => {
                          const next = verifyValues.slice();
                          next[i] = e.target.value;
                          setVerifyValues(next);
                        }}
                        style={{
                          background: 'transparent', border: 0,
                          borderBottom: '1px solid var(--border)',
                          padding: '6px 2px', color: 'var(--fg-1)',
                          fontFamily: 'var(--font-mono)', fontSize: 16, outline: 0,
                        }}
                      />
                    </label>
                  ))}
                </div>
                {verifyError && (
                  <span style={{ color: 'var(--semantic-warm)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                    {verifyError}
                  </span>
                )}
                <button
                  onClick={submitVerification}
                  disabled={verifyValues.some((v) => v.trim() === '')}
                  style={{
                    alignSelf: 'flex-start',
                    background: 'transparent', color: 'var(--fg-1)',
                    border: '1px solid var(--border-strong)', padding: '8px 14px',
                    borderRadius: 8, cursor: 'pointer',
                    fontFamily: 'var(--font-display)', fontSize: 13,
                  }}
                >
                  Confirm phrase
                </button>
              </div>
            )}
            {recoveryAcked && (
              <div style={{
                padding: '10px 14px', borderRadius: 8,
                border: '1px solid var(--accent-star-ring)',
                background: 'var(--accent-star-soft)',
                color: 'var(--accent-star)',
                fontFamily: 'var(--font-mono)', fontSize: 12,
              }}>
                Saved. You can move on.
              </div>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <h1 style={titleStyle}>Your first prompt.</h1>
            <p style={subStyle}>Tirea asks one question a day. The first one is small. Take as long as you need.</p>
            <div style={{
              padding: 24, borderRadius: 14,
              background: 'var(--bg-1)', border: '1px solid var(--border)',
            }}>
              <div style={{ ...brandRow, marginBottom: 10 }}>
                <Star size={11} lit />
                Today's prompt
              </div>
              <div style={{
                fontFamily: 'var(--font-display)', fontSize: 24, lineHeight: 1.25,
                letterSpacing: '-0.01em', color: 'var(--fg-1)',
              }}>What's quietly taking up space?</div>
            </div>
          </>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
          <div style={{ display: 'flex', gap: 6, flex: 1 }}>
            {Array.from({ length: STEP_COUNT }).map((_, k) => (
              <div key={k} style={{
                flex: 1, height: 3, borderRadius: 2,
                background: k <= step ? 'var(--accent-star)' : 'var(--border)',
                transition: 'background 220ms var(--ease-out)',
              }} />
            ))}
          </div>
          <button
            onClick={next}
            disabled={!canContinue}
            style={{
              background: canContinue ? 'var(--fg-1)' : 'var(--surface-2)',
              color: canContinue ? 'var(--bg-1)' : 'var(--fg-3)',
              border: 0,
              padding: '11px 22px', borderRadius: 10,
              fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 500,
              cursor: canContinue ? 'pointer' : 'not-allowed',
              opacity: canContinue ? 1 : 0.5,
            }}
          >
            {step === STEP_COUNT - 1 ? 'Begin →' : 'Continue →'}
          </button>
        </div>
      </div>
    </div>
  );
}

const brandRow: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 8,
  color: 'var(--accent-star)', fontFamily: 'var(--font-mono)',
  fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase',
};
const titleStyle: React.CSSProperties = {
  fontFamily: 'var(--font-display)', fontSize: 38, lineHeight: 1.1,
  letterSpacing: '-0.02em', fontWeight: 400, margin: 0,
  fontVariationSettings: '"opsz" 96',
};
const subStyle: React.CSSProperties = {
  color: 'var(--fg-2)', fontSize: 17, lineHeight: 1.55, margin: 0,
};
const labelStyle: React.CSSProperties = {
  fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.06em',
  textTransform: 'uppercase', color: 'var(--fg-3)',
};
const privacyNoteStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'flex-start', gap: 10,
  padding: '12px 14px', marginTop: 4,
  borderRadius: 10, background: 'var(--bg-1)',
  border: '1px solid var(--border)',
  color: 'var(--fg-2)',
  fontFamily: 'var(--font-body)', fontSize: 14, lineHeight: 1.5,
};

