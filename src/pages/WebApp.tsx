import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Search, Settings, Calendar, Target, Sparkles,
} from 'lucide-react';
import Star from '../components/Star';
import { TireaEditor } from '../editor';

type View = 'today' | 'entry';
type NavId = 'today' | 'entries' | 'goals' | 'brainstorm' | 'search' | 'p1' | 'p2';

export default function WebApp() {
  const [view, setView] = useState<View>('today');
  const [active, setActive] = useState<NavId>('today');

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-1)', overflow: 'hidden' }}>
      <Sidebar
        active={active}
        onNav={(id) => {
          setActive(id);
          if (id === 'today') setView('today');
        }}
        onNew={() => { setActive('today'); setView('entry'); }}
      />
      <div className="fade-in" key={view} style={{ flex: 1, minWidth: 0 }}>
        {view === 'entry' ? <Entry onBack={() => setView('today')} /> : <Today onNew={() => setView('entry')} />}
      </div>
    </div>
  );
}

/* -------------------- Sidebar -------------------- */

function Sidebar({
  active, onNav, onNew,
}: {
  active: NavId; onNav: (id: NavId) => void; onNew: () => void;
}) {
  const Item = ({
    id, icon, label, count,
  }: {
    id: NavId; icon: React.ReactNode; label: string; count?: string;
  }) => {
    const isActive = active === id;
    return (
      <button
        onClick={() => onNav(id)}
        style={{
          display: 'flex', alignItems: 'center', gap: 10, width: '100%',
          padding: '8px 12px',
          background: isActive ? 'var(--surface-hover)' : 'transparent',
          border: 0, borderRadius: 8,
          color: isActive ? 'var(--fg-1)' : 'var(--fg-2)',
          fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 500,
          letterSpacing: '-0.005em', cursor: 'pointer', textAlign: 'left',
          transition: 'all 180ms var(--ease-out)',
        }}
      >
        <span style={{ color: isActive ? 'var(--accent-star)' : 'var(--fg-3)', display: 'inline-flex' }}>
          {icon}
        </span>
        <span style={{ flex: 1 }}>{label}</span>
        {count != null && (
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)' }}>
            {count}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside style={{
      width: 240, padding: '20px 14px',
      borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', gap: 6,
      background: 'var(--bg-0)',
    }}>
      <Link to="/" style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '4px 8px 14px', color: 'var(--fg-1)',
        textDecoration: 'none',
      }}>
        <Star size={18} lit />
        <span style={{
          fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 500,
          letterSpacing: '-0.01em',
        }}>Tirea</span>
      </Link>

      <button onClick={onNew} style={{
        background: 'var(--fg-1)', color: 'var(--bg-1)', border: 0,
        padding: '9px 12px', borderRadius: 10, marginBottom: 12,
        fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 500,
        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
        justifyContent: 'flex-start',
      }}>
        <Plus size={14} strokeWidth={1.5} />
        New entry
        <span style={{ marginLeft: 'auto', opacity: 0.5, fontFamily: 'var(--font-mono)', fontSize: 11 }}>⌘N</span>
      </button>

      <Item id="today" icon={<Star size={16} lit={active === 'today'} />} label="Today" />
      <Item id="entries" icon={<Calendar size={16} strokeWidth={1.5} />} label="Entries" count="142" />
      <Item id="goals" icon={<Target size={16} strokeWidth={1.5} />} label="Goals" count="3" />
      <Item id="brainstorm" icon={<Sparkles size={16} strokeWidth={1.5} />} label="Brainstorm" count="8" />
      <Item id="search" icon={<Search size={16} strokeWidth={1.5} />} label="Search" />

      <div style={{
        marginTop: 20, padding: '0 8px 6px',
        fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.06em',
        textTransform: 'uppercase', color: 'var(--fg-4)',
      }}>Pinned</div>
      <Item id="p1" icon={<span aria-hidden>·</span>} label="The shape of a quiet week" />
      <Item id="p2" icon={<span aria-hidden>·</span>} label="Things I keep starting" />

      <div style={{
        marginTop: 'auto', padding: '12px 8px',
        borderTop: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: 10,
      }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%',
          background: 'var(--accent-star-soft)', color: 'var(--accent-star)',
          display: 'grid', placeItems: 'center',
          fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 500,
        }}>W</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 13, color: 'var(--fg-1)' }}>Wren</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--fg-3)' }}>12 day streak</span>
        </div>
        <button aria-label="Settings" style={{
          marginLeft: 'auto', background: 'transparent', border: 0,
          color: 'var(--fg-3)', cursor: 'pointer', padding: 6,
        }}>
          <Settings size={16} strokeWidth={1.5} />
        </button>
      </div>
    </aside>
  );
}

/* -------------------- Today -------------------- */

const recent = [
  { date: 'Yesterday · 10:14 pm', mood: 'tender', title: 'A quieter afternoon than I expected', preview: "It rained the whole afternoon. I watched the window for a long time and didn't feel the urge to do anything else.", replied: true },
  { date: 'Sun · 8:02 am', mood: 'restless', title: 'Three things to untangle this week', preview: "The conversation with M. The book I keep restarting. The walk I never take in the morning.", replied: false },
  { date: 'Sat · 6:30 pm', mood: 'clear', title: 'What I noticed at the market', preview: "I bought peaches that weren't quite ripe. I'll eat them in three days, not now.", replied: true },
];

function Today({ onNew }: { onNew: () => void }) {
  return (
    <main style={{
      flex: 1, height: '100vh', overflow: 'auto',
      padding: '40px 56px 80px', background: 'var(--bg-1)',
    }}>
      <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 36 }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{
            fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: 'var(--fg-3)',
          }}>Tuesday · May 6 · 7:42 pm</span>
          <h1 style={{
            fontFamily: 'var(--font-display)', fontSize: 44, fontWeight: 400,
            letterSpacing: '-0.02em', lineHeight: 1.1,
            fontVariationSettings: '"opsz" 96', margin: 0, color: 'var(--fg-1)',
          }}>
            Good evening, <em style={{ color: 'var(--fg-2)' }}>Wren.</em>
          </h1>
        </header>

        <section style={{
          padding: '28px 32px', borderRadius: 20,
          background: 'var(--surface-1)', border: '1px solid var(--border)',
          boxShadow: 'var(--inset-highlight-strong)',
          display: 'flex', flexDirection: 'column', gap: 14,
        }}>
          <span style={{
            display: 'flex', alignItems: 'center', gap: 8,
            color: 'var(--accent-star)',
            fontFamily: 'var(--font-mono)', fontSize: 11,
            letterSpacing: '0.06em', textTransform: 'uppercase',
          }}>
            <Star size={12} lit /> Today's prompt
          </span>
          <div style={{
            fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 400,
            lineHeight: 1.2, letterSpacing: '-0.015em',
            color: 'var(--fg-1)', maxWidth: 540,
          }}>
            What's quietly taking up space?
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <button onClick={onNew} style={{
              background: 'var(--fg-1)', color: 'var(--bg-1)', border: 0,
              padding: '10px 18px', borderRadius: 10,
              fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 500, cursor: 'pointer',
            }}>Begin</button>
            <button style={{
              background: 'transparent', color: 'var(--fg-3)', border: 0,
              padding: '10px 12px',
              fontFamily: 'var(--font-display)', fontSize: 14, cursor: 'pointer',
            }}>Skip for today</button>
          </div>
        </section>

        <section>
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
            marginBottom: 8,
          }}>
            <span style={{
              fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
              textTransform: 'uppercase', color: 'var(--fg-3)',
            }}>Recent entries</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)' }}>3 of 142</span>
          </div>
          {recent.map((e, i) => (
            <button key={i} onClick={onNew} style={{
              background: 'transparent', border: 0, padding: '16px 0',
              borderBottom: '1px solid var(--border)',
              display: 'flex', flexDirection: 'column', gap: 6,
              textAlign: 'left', cursor: 'pointer', width: '100%', color: 'inherit',
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 10,
                fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-3)',
                letterSpacing: '0.04em',
              }}>
                <span>{e.date}</span><span>·</span><span>{e.mood}</span>
                {e.replied && <span style={{ marginLeft: 'auto', color: 'var(--accent-star)' }}>★ companion replied</span>}
              </div>
              <div style={{
                fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 500,
                color: 'var(--fg-1)', letterSpacing: '-0.005em',
              }}>{e.title}</div>
              <div style={{
                fontFamily: 'var(--font-body)', fontSize: 16, lineHeight: 1.55, color: 'var(--fg-2)',
              }}>{e.preview}</div>
            </button>
          ))}
        </section>
      </div>
    </main>
  );
}

/* -------------------- Entry composer -------------------- */

function Entry({ onBack }: { onBack: () => void }) {
  const initialContent = `<p>It rained the whole afternoon. I watched the window for a long time and didn't feel the urge to do anything else — which is rare lately.</p><p>I think there is a kind of permission I haven't given myself in months. To not produce anything. To not optimize. Just to watch.</p><p></p>`;

  return (
    <main style={{
      flex: 1, height: '100vh', overflow: 'auto',
      padding: '40px 56px 80px', background: 'var(--bg-1)',
    }}>
      <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <button onClick={onBack} style={{
          background: 'transparent', border: 0, color: 'var(--fg-3)',
          fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.04em',
          cursor: 'pointer', alignSelf: 'flex-start', padding: 0,
        }}>← Back to today</button>

        <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{
            display: 'flex', alignItems: 'center', gap: 6,
            fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: 'var(--accent-star)',
          }}>
            <Star size={11} lit /> Prompt · Tuesday May 6
          </span>
          <h2 style={{
            fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500,
            letterSpacing: '-0.01em', lineHeight: 1.2, margin: 0,
          }}>What's quietly taking up space?</h2>
        </header>

        <TireaEditor
          content={initialContent}
          placeholder="Begin where you are. Type / for blocks."
        />

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span style={chip(true)}>★ today</span>
          <span style={chip()}>tender</span>
          <span style={chip()}>untangle</span>
          <button style={{
            ...chip(), border: '1px solid var(--border)',
            background: 'transparent', color: 'var(--fg-3)', cursor: 'pointer',
          }}>+ tag</button>
        </div>

        <div style={{
          background: 'var(--surface-1)', border: '1px solid var(--border)',
          borderRadius: 16, padding: '20px 22px', boxShadow: 'var(--inset-highlight)',
          display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12,
        }}>
          <span style={{
            display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-star)',
            fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.06em',
            textTransform: 'uppercase',
          }}>
            <Star size={11} lit /> Companion
          </span>
          <p style={{
            margin: 0, fontFamily: 'var(--font-body)', fontSize: 17, lineHeight: 1.55,
            color: 'var(--fg-1)',
          }}>
            A few things stood out — the rain, the stillness, the rarity of it.
            You called the urge to do something else <em>rare lately</em>. What changed, do you think?
          </p>
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            {['Stay with this', 'Push back', 'Ask differently'].map((label) => (
              <button key={label} style={{
                background: 'transparent', border: '1px solid var(--border)',
                color: 'var(--fg-2)', padding: '6px 12px', borderRadius: 8,
                fontFamily: 'var(--font-display)', fontSize: 13, cursor: 'pointer',
              }}>{label}</button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

function chip(active = false): React.CSSProperties {
  return {
    padding: '4px 10px', borderRadius: 6, display: 'inline-flex', alignItems: 'center',
    background: active ? 'var(--accent-star-soft)' : 'oklch(1 0 0 / 0.04)',
    color: active ? 'var(--accent-star)' : 'var(--fg-2)',
    fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.02em',
  };
}
