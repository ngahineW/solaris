import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, ArrowLeft, Pencil, Sparkles, Clock } from 'lucide-react';
import Star from '../components/Star';
import IOSDevice from './mobile/IOSDevice';

type Tab = 'today' | 'write' | 'brainstorm';

export default function Mobile() {
  const [tab, setTab] = useState<Tab>('today');
  const [view, setView] = useState<Tab>('today');

  const handleTab = (t: Tab) => {
    setTab(t);
    setView(t);
  };

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg-0)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'flex-start',
      padding: '40px 16px 80px', gap: 16,
    }}>
      <Link to="/" style={{
        color: 'var(--fg-3)', textDecoration: 'none',
        fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
        textTransform: 'uppercase',
      }}>← Back to home</Link>

      <IOSDevice width={380} height={780} dark>
        <div style={{
          height: '100%', display: 'flex', flexDirection: 'column',
          paddingTop: 54, background: 'var(--bg-1)', minHeight: 0,
        }}>
          <div className="fade-in" key={view} style={{
            flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
          }}>
            {view === 'today' && <Today onOpenEntry={() => { setTab('write'); setView('write'); }} />}
            {view === 'write' && <Entry onBack={() => { setTab('today'); setView('today'); }} />}
            {view === 'brainstorm' && <Brainstorm />}
          </div>
          <TabBar active={tab} onChange={handleTab} />
        </div>
      </IOSDevice>
    </div>
  );
}

/* -------------------- Atoms -------------------- */

function TopBar({ title, left, right }: { title: string; left?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div style={{
      position: 'sticky', top: 0, zIndex: 10,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '10px 16px', height: 48,
      background: 'oklch(0.18 0.02 270 / 0.7)',
      backdropFilter: 'blur(20px) saturate(140%)',
      WebkitBackdropFilter: 'blur(20px) saturate(140%)',
      borderBottom: '1px solid var(--border)',
      color: 'var(--fg-1)',
    }}>
      <div style={{ width: 60, display: 'flex', justifyContent: 'flex-start' }}>{left}</div>
      <div style={{
        fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 500,
        letterSpacing: '-0.01em', color: 'var(--fg-1)',
      }}>{title}</div>
      <div style={{ width: 60, display: 'flex', justifyContent: 'flex-end' }}>{right}</div>
    </div>
  );
}

function IconButton({ children, onClick, label }: {
  children: React.ReactNode; onClick?: () => void; label?: string;
}) {
  return (
    <button onClick={onClick} aria-label={label} style={{
      background: 'transparent', border: 0, color: 'var(--fg-2)',
      width: 32, height: 32, display: 'grid', placeItems: 'center',
      borderRadius: 8, cursor: 'pointer',
    }}>{children}</button>
  );
}

function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  const Btn = ({ id, label, icon }: { id: Tab; label: string; icon: React.ReactNode }) => (
    <button onClick={() => onChange(id)} style={{
      background: 'transparent', border: 0, padding: '8px 4px',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
      color: active === id ? 'var(--accent-star)' : 'var(--fg-3)',
      fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.04em',
      cursor: 'pointer', transition: 'color 220ms var(--ease-out)', flex: 1,
    }}>
      {icon}<span>{label}</span>
    </button>
  );
  return (
    <div style={{
      position: 'sticky', bottom: 0, zIndex: 10,
      display: 'flex', justifyContent: 'space-around',
      padding: '6px 12px 22px',
      background: 'oklch(0.18 0.02 270 / 0.78)',
      backdropFilter: 'blur(20px) saturate(140%)',
      WebkitBackdropFilter: 'blur(20px) saturate(140%)',
      borderTop: '1px solid var(--border)',
    }}>
      <Btn id="today" label="Today" icon={<Star size={22} lit={active === 'today'} />} />
      <Btn id="write" label="Write" icon={<Pencil size={22} strokeWidth={1.5} />} />
      <Btn id="brainstorm" label="Brainstorm" icon={<Sparkles size={22} strokeWidth={1.5} />} />
    </div>
  );
}

function Chip({ children, active }: { children: React.ReactNode; active?: boolean }) {
  return (
    <span style={{
      padding: '4px 10px', borderRadius: 6,
      background: active ? 'var(--accent-star-soft)' : 'oklch(1 0 0 / 0.04)',
      color: active ? 'var(--accent-star)' : 'var(--fg-2)',
      fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.02em',
    }}>{children}</span>
  );
}

function EntryRow({
  date, title, preview, mood, replied, onClick,
}: {
  date: string; title: string; preview: string; mood?: string; replied?: boolean; onClick?: () => void;
}) {
  return (
    <button onClick={onClick} style={{
      background: 'transparent', border: 0, padding: '14px 0',
      display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'left',
      borderBottom: '1px solid var(--border)', cursor: 'pointer', width: '100%',
      color: 'inherit',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)',
        letterSpacing: '0.04em',
      }}>
        <span>{date}</span>
        {mood && <><span>·</span><span>{mood}</span></>}
        {replied && <span style={{ marginLeft: 'auto', color: 'var(--accent-star)' }}>★ replied</span>}
      </div>
      <div style={{
        fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 500,
        color: 'var(--fg-1)', letterSpacing: '-0.005em',
      }}>{title}</div>
      <div style={{
        fontFamily: 'var(--font-body)', fontSize: 15, lineHeight: 1.5, color: 'var(--fg-2)',
      }}>{preview}</div>
    </button>
  );
}

function PromptCard({ onBegin, onSkip }: { onBegin: () => void; onSkip: () => void }) {
  return (
    <div style={{
      padding: '24px 22px', borderRadius: 20,
      background: 'var(--surface-1)', border: '1px solid var(--border)',
      boxShadow: 'var(--inset-highlight-strong)',
      display: 'flex', flexDirection: 'column', gap: 16,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        color: 'var(--accent-star)',
        fontFamily: 'var(--font-mono)', fontSize: 11,
        letterSpacing: '0.06em', textTransform: 'uppercase',
      }}>
        <Star size={12} lit /> Today's prompt
      </div>
      <div style={{
        fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 400,
        lineHeight: 1.15, letterSpacing: '-0.015em', color: 'var(--fg-1)',
        fontVariationSettings: '"opsz" 96',
      }}>
        What's quietly taking up space?
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
        <button onClick={onBegin} style={{
          background: 'var(--fg-1)', color: 'var(--bg-1)', border: 0,
          padding: '10px 18px', borderRadius: 10,
          fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 500,
          letterSpacing: '-0.005em', cursor: 'pointer',
        }}>Begin</button>
        <button onClick={onSkip} style={{
          background: 'transparent', color: 'var(--fg-3)', border: 0,
          padding: '10px 12px', borderRadius: 10,
          fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 500, cursor: 'pointer',
        }}>Skip for today</button>
      </div>
    </div>
  );
}

/* -------------------- Today -------------------- */

function Today({ onOpenEntry }: { onOpenEntry: () => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-1)' }}>
      <TopBar
        title="Today"
        left={<IconButton label="Search"><Search size={20} strokeWidth={1.5} /></IconButton>}
        right={<IconButton label="Highlight"><Star size={20} /></IconButton>}
      />
      <div className="no-scrollbar" style={{
        flex: 1, overflow: 'auto',
        padding: '20px 20px 24px',
        display: 'flex', flexDirection: 'column', gap: 24,
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{
            fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: 'var(--fg-3)',
          }}>Tuesday · May 6</span>
          <span style={{
            fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 400,
            color: 'var(--fg-1)', letterSpacing: '-0.02em', lineHeight: 1.1,
          }}>
            Good evening,<br /><em style={{ color: 'var(--fg-2)' }}>Wren.</em>
          </span>
        </div>

        <PromptCard onBegin={onOpenEntry} onSkip={() => {}} />

        <div style={{
          display: 'flex', alignItems: 'center', gap: 14,
          padding: '14px 16px', borderRadius: 14,
          border: '1px solid var(--border)', background: 'var(--surface-1)',
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            display: 'grid', placeItems: 'center',
            background: 'var(--accent-star-soft)', color: 'var(--accent-star)',
          }}>
            <Star size={18} lit />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{
              fontFamily: 'var(--font-display)', fontSize: 17,
              color: 'var(--fg-1)', fontWeight: 500,
            }}>12 days</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)' }}>
              The habit is holding.
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{
            display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
            marginBottom: 4,
          }}>
            <span style={{
              fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
              textTransform: 'uppercase', color: 'var(--fg-3)',
            }}>Recent</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)' }}>3 entries</span>
          </div>
          <EntryRow
            date="Yesterday · 10:14 pm" mood="tender"
            title="A quieter afternoon than I expected"
            preview="It rained the whole afternoon. I watched the window for a long time and didn't feel the urge to do anything else."
            replied onClick={onOpenEntry}
          />
          <EntryRow
            date="Sun · 8:02 am" mood="restless"
            title="Three things to untangle this week"
            preview="The conversation with M. The book I keep restarting. The walk I never take in the morning."
            onClick={onOpenEntry}
          />
          <EntryRow
            date="Sat · 6:30 pm" mood="clear"
            title="What I noticed at the market"
            preview="I bought peaches that weren't quite ripe. I'll eat them in three days, not now."
            replied onClick={onOpenEntry}
          />
        </div>
      </div>
    </div>
  );
}

/* -------------------- Entry -------------------- */

function Entry({ onBack }: { onBack: () => void }) {
  const [text, setText] = useState(
    "It rained the whole afternoon. I watched the window for a long time and didn't feel the urge to do anything else — which is rare lately.\n\n"
  );
  const [showReply, setShowReply] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-1)' }}>
      <TopBar
        title="Tuesday"
        left={<IconButton onClick={onBack} label="Back"><ArrowLeft size={22} strokeWidth={1.5} /></IconButton>}
        right={<span style={{
          fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)',
          letterSpacing: '0.04em',
        }}>Saved</span>}
      />
      <div className="no-scrollbar" style={{
        flex: 1, overflow: 'auto',
        padding: '18px 22px 24px',
        display: 'flex', flexDirection: 'column', gap: 18,
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{
            display: 'flex', alignItems: 'center', gap: 6,
            fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: 'var(--accent-star)',
          }}>
            <Star size={11} lit /> Prompt
          </span>
          <span style={{
            fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 500,
            color: 'var(--fg-1)', letterSpacing: '-0.01em', lineHeight: 1.25,
          }}>What's quietly taking up space?</span>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Begin where you are"
          style={{
            background: 'transparent', border: 0, outline: 0, resize: 'none',
            color: 'var(--fg-1)', fontFamily: 'var(--font-body)',
            fontSize: 17, lineHeight: 1.6, minHeight: 200, width: '100%',
          }}
        />

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Chip active>★ today</Chip>
          <Chip>tender</Chip>
          <Chip>untangle</Chip>
          <span style={{
            padding: '4px 10px', borderRadius: 6,
            border: '1px solid var(--border)', color: 'var(--fg-3)',
            fontFamily: 'var(--font-mono)', fontSize: 11,
          }}>+ tag</span>
        </div>

        {showReply && (
          <div style={{
            background: 'var(--surface-1)', border: '1px solid var(--border)',
            borderRadius: 16, padding: 18,
            boxShadow: 'var(--inset-highlight)',
            display: 'flex', flexDirection: 'column', gap: 10,
            animation: 'fadeIn 360ms var(--ease-out)',
          }}>
            <span style={{
              display: 'flex', alignItems: 'center', gap: 6,
              color: 'var(--accent-star)',
              fontFamily: 'var(--font-mono)', fontSize: 10,
              letterSpacing: '0.06em', textTransform: 'uppercase',
            }}>
              <Star size={11} lit /> Companion
            </span>
            <div style={{
              fontFamily: 'var(--font-body)', fontSize: 16, lineHeight: 1.55,
              color: 'var(--fg-1)',
            }}>
              A few things stood out — the rain, the stillness, the rarity of it.
              You called it quiet. What did the quiet hold for you, exactly?
            </div>
          </div>
        )}
      </div>

      <div style={{
        borderTop: '1px solid var(--border)', padding: '10px 16px',
        display: 'flex', alignItems: 'center', gap: 10,
        background: 'var(--bg-1)',
      }}>
        <Clock size={13} strokeWidth={1.5} color="var(--fg-3)" />
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)' }}>
          4 min · 142 words
        </span>
        <button onClick={() => setShowReply(true)} style={{
          marginLeft: 'auto',
          background: 'var(--accent-star-soft)', color: 'var(--accent-star)',
          border: '1px solid var(--accent-star-ring)',
          padding: '8px 14px', borderRadius: 10,
          fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 500,
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <Star size={12} lit /> Ask companion
        </button>
      </div>
    </div>
  );
}

/* -------------------- Brainstorm -------------------- */

function Brainstorm() {
  const nodes = [
    { id: 1, x: 50, y: 80, w: 130, label: 'Slow mornings', kind: 'seed' as const },
    { id: 2, x: 200, y: 40, w: 120, label: 'Walk before phone', kind: 'leaf' as const },
    { id: 3, x: 215, y: 120, w: 110, label: 'No screens', kind: 'leaf' as const },
    { id: 4, x: 60, y: 220, w: 140, label: 'What "rest" means', kind: 'seed' as const },
    { id: 5, x: 215, y: 260, w: 130, label: 'Boredom = signal', kind: 'leaf' as const },
    { id: 6, x: 50, y: 360, w: 150, label: 'Not always doing', kind: 'leaf' as const },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-1)' }}>
      <TopBar
        title="Brainstorm"
        left={<IconButton label="Back"><ArrowLeft size={22} strokeWidth={1.5} /></IconButton>}
        right={<IconButton label="Add node"><Plus size={22} strokeWidth={1.5} /></IconButton>}
      />
      <div className="no-scrollbar" style={{
        flex: 1, overflow: 'auto', padding: '12px 0 24px', position: 'relative',
      }}>
        <div style={{ padding: '6px 22px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{
            fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: 'var(--fg-3)',
          }}>Started Mar 14 · 8 nodes</span>
          <span style={{
            fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500,
            letterSpacing: '-0.01em',
          }}>The shape of a quiet week</span>
        </div>

        <div style={{
          position: 'relative', height: 460, margin: '0 14px',
          borderRadius: 16, border: '1px solid var(--border)',
          background: 'var(--surface-1)', overflow: 'hidden',
          boxShadow: 'var(--inset-highlight)',
        }}>
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: 'radial-gradient(oklch(1 0 0 / 0.06) 1px, transparent 1px)',
            backgroundSize: '20px 20px', opacity: 0.7,
          }} />
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            <line x1="115" y1="105" x2="200" y2="65" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="115" y1="105" x2="215" y2="145" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="120" y1="245" x2="215" y2="285" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="120" y1="245" x2="115" y2="385" stroke="var(--border-strong)" strokeWidth="1" />
          </svg>
          {nodes.map((n) => (
            <div key={n.id} style={{
              position: 'absolute', left: n.x, top: n.y, width: n.w,
              padding: '8px 12px', borderRadius: 10,
              background: n.kind === 'seed' ? 'var(--surface-2)' : 'oklch(1 0 0 / 0.03)',
              border: `1px solid ${n.kind === 'seed' ? 'var(--accent-star-ring)' : 'var(--border)'}`,
              color: 'var(--fg-1)',
              fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 500,
              letterSpacing: '-0.005em',
              boxShadow: n.kind === 'seed' ? 'var(--inset-highlight-strong)' : 'var(--inset-highlight)',
            }}>
              {n.kind === 'seed' && <span style={{ color: 'var(--accent-star)', marginRight: 6 }}>★</span>}
              {n.label}
            </div>
          ))}
        </div>

        <div style={{ padding: '14px 22px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={14} strokeWidth={1.5} color="var(--fg-3)" />
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)' }}>
            Long-press a node to ask the companion to expand it.
          </span>
        </div>
      </div>
    </div>
  );
}
