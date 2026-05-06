import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import { useState } from 'react';
import { PromptCard } from './blocks/PromptCard';
import { CompanionReply } from './blocks/CompanionReply';
import { Remember } from './blocks/Remember';
import { Callout } from './blocks/Callout';
import { SlashCommand } from './extensions/SlashCommand';
import { SlashMenu } from './SlashMenu';
import './editor.css';

/**
 * Tirea's main editor component.
 *
 * Composed from TipTap's StarterKit (paragraph, headings, lists, quote,
 * divider, history, bold/italic/code) + Tirea's identity blocks (prompt
 * card, companion reply, /remember, callout) + the slash command
 * extension. Yjs binding is added later by the WebApp / Mobile pages.
 */

export interface TireaEditorProps {
  /** Initial content as TipTap JSON or HTML. Optional. */
  content?: string;
  /** Placeholder shown on empty editor. */
  placeholder?: string;
  /** Called whenever the document changes — debounce upstream. */
  onChange?: (editor: Editor) => void;
  /** Called when the editor mounts so the parent can keep a handle. */
  onReady?: (editor: Editor) => void;
  /** When true, renders in read-only mode (e.g. for past entries). */
  readOnly?: boolean;
}

export function TireaEditor({
  content,
  placeholder = 'Begin where you are',
  onChange,
  onReady,
  readOnly = false,
}: TireaEditorProps) {
  const [slashState, setSlashState] = useState<{
    open: boolean;
    query: string;
    coords: { left: number; top: number; bottom: number };
  }>({ open: false, query: '', coords: { left: 0, top: 0, bottom: 0 } });

  const editor = useEditor({
    editable: !readOnly,
    content: content ?? '',
    extensions: [
      StarterKit.configure({
        heading: { levels: [2] },
        codeBlock: false,
        // We don't ship code blocks for v1.
      }),
      Placeholder.configure({ placeholder }),
      Link.configure({ openOnClick: false }),
      PromptCard,
      CompanionReply,
      Remember,
      Callout,
      SlashCommand.configure({
        onOpen: (coords) => setSlashState({ open: true, query: '', coords }),
        onUpdate: (query, coords) => setSlashState({ open: true, query, coords }),
        onClose: () => setSlashState((s) => (s.open ? { ...s, open: false } : s)),
      }),
    ],
    onCreate: ({ editor }) => onReady?.(editor),
    onUpdate: ({ editor }) => onChange?.(editor),
    editorProps: {
      attributes: {
        class: 'tirea-editor',
        spellcheck: 'true',
      },
    },
  });

  return (
    <div className="tirea-editor-shell">
      <EditorContent editor={editor} />
      {editor && slashState.open && (
        <SlashMenu
          editor={editor}
          query={slashState.query}
          coords={slashState.coords}
          onClose={() => setSlashState((s) => ({ ...s, open: false }))}
        />
      )}
    </div>
  );
}
