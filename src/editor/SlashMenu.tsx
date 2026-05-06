import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  Heading2, List, ListOrdered, Quote, Minus, MessageCircle, Bookmark, Info,
} from 'lucide-react';
import Star from '../components/Star';

/**
 * Tirea slash menu — the dropdown shown when the user types `/`.
 *
 * Renders Tirea's serif + sentence-case items. Keyboard-first:
 * arrow keys + Enter, Esc to dismiss. Mouse hover also works.
 */

export interface SlashMenuItem {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  run(editor: Editor): void;
}

export const SLASH_ITEMS: SlashMenuItem[] = [
  {
    id: 'h2',
    label: 'Heading',
    description: 'Section heading',
    icon: <Heading2 size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).setNode('heading', { level: 2 }).run(),
  },
  {
    id: 'bullet',
    label: 'Bulleted list',
    description: 'Plain list',
    icon: <List size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).toggleBulletList().run(),
  },
  {
    id: 'numbered',
    label: 'Numbered list',
    description: 'Ordered list',
    icon: <ListOrdered size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).toggleOrderedList().run(),
  },
  {
    id: 'quote',
    label: 'Quote',
    description: 'Excerpt or block quote',
    icon: <Quote size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).toggleBlockquote().run(),
  },
  {
    id: 'divider',
    label: 'Divider',
    description: 'Horizontal hairline',
    icon: <Minus size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).setHorizontalRule().run(),
  },
  {
    id: 'callout',
    label: 'Callout',
    description: 'A note to your future self',
    icon: <Info size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).toggleCallout().run(),
  },
  {
    id: 'remember',
    label: 'Remember this',
    description: 'Add to Tirea’s notebook',
    icon: <Bookmark size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).setRemember().run(),
  },
  {
    id: 'companion',
    label: 'Ask companion',
    description: 'Insert a reflection from Tirea',
    icon: <MessageCircle size={18} strokeWidth={1.5} />,
    run: (e) => e.chain().focus().deleteRange(removeSlashRange(e)).insertCompanionReply('').run(),
  },
  {
    id: 'prompt',
    label: 'Today’s prompt',
    description: 'Insert today’s prompt card',
    icon: <Star size={18} lit />,
    run: (e) =>
      e
        .chain()
        .focus()
        .deleteRange(removeSlashRange(e))
        .insertPromptCard({ prompt: 'What’s quietly taking up space?', date: '' })
        .run(),
  },
];

/** Compute the range to remove (the `/` plus any typed query) before running a command. */
function removeSlashRange(editor: Editor): { from: number; to: number } {
  const { state } = editor;
  const { $from } = state.selection;
  const text = $from.parent.textBetween(0, $from.parentOffset, undefined, '\n');
  const slash = text.lastIndexOf('/');
  if (slash < 0) return { from: state.selection.from, to: state.selection.from };
  const start = $from.start() + slash;
  return { from: start, to: state.selection.from };
}

interface MenuProps {
  editor: Editor;
  query: string;
  coords: { left: number; top: number; bottom: number };
  onClose(): void;
}

export function SlashMenu({ editor, query, coords, onClose }: MenuProps) {
  const items = SLASH_ITEMS.filter(
    (i) => i.label.toLowerCase().includes(query.toLowerCase()) || i.id.includes(query.toLowerCase())
  );
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((a) => Math.min(items.length - 1, a + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        items[active]?.run(editor);
        onClose();
      } else if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [items, active, editor, onClose]);

  if (items.length === 0) return null;

  return (
    <div
      ref={ref}
      className="tirea-slash-menu"
      style={{ left: coords.left, top: coords.bottom + 6 }}
      role="listbox"
    >
      {items.map((item, i) => (
        <button
          key={item.id}
          role="option"
          aria-selected={i === active}
          className={`tirea-slash-item ${i === active ? 'is-active' : ''}`}
          onMouseEnter={() => setActive(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            item.run(editor);
            onClose();
          }}
        >
          <span className="tirea-slash-icon">{item.icon}</span>
          <span className="tirea-slash-meta">
            <span className="tirea-slash-label">{item.label}</span>
            <span className="tirea-slash-desc">{item.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
