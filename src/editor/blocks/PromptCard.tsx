import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import Star from '../../components/Star';

/**
 * Prompt card — Tirea's daily prompt rendered as a block at the top of an entry.
 * Created automatically when an entry is opened from a "Begin" CTA.
 */

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    promptCard: {
      insertPromptCard: (attrs: { prompt: string; date: string }) => ReturnType;
    };
  }
}

export const PromptCard = Node.create({
  name: 'promptCard',
  group: 'block',
  atom: true,
  draggable: false,
  selectable: false,
  addAttributes() {
    return {
      prompt: { default: '' },
      date: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="prompt-card"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'prompt-card' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(PromptCardView);
  },
  addCommands() {
    return {
      insertPromptCard:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },
});

function PromptCardView({ node }: NodeViewProps) {
  const { prompt, date } = node.attrs as { prompt: string; date: string };
  return (
    <NodeViewWrapper as="div" className="tirea-prompt-card" contentEditable={false}>
      <div className="tirea-prompt-eyebrow">
        <Star size={11} lit />
        <span>Prompt{date ? ` · ${date}` : ''}</span>
      </div>
      <div className="tirea-prompt-question">{prompt || 'What’s quietly taking up space?'}</div>
    </NodeViewWrapper>
  );
}
