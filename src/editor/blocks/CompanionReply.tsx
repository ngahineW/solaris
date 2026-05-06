import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import Star from '../../components/Star';

/**
 * Companion reply — the AI companion's response embedded inline in
 * the entry. Inserted when the user taps "Ask companion" from the
 * editor toolbar.
 */

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    companionReply: {
      insertCompanionReply: (text: string) => ReturnType;
    };
  }
}

export const CompanionReply = Node.create({
  name: 'companionReply',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      text: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="companion-reply"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'companion-reply' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CompanionReplyView);
  },
  addCommands() {
    return {
      insertCompanionReply:
        (text) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { text } }),
    };
  },
});

function CompanionReplyView({ node }: NodeViewProps) {
  const { text } = node.attrs as { text: string };
  return (
    <NodeViewWrapper as="div" className="tirea-companion-card" contentEditable={false}>
      <div className="tirea-companion-eyebrow">
        <Star size={11} lit />
        <span>Companion</span>
      </div>
      <div className="tirea-companion-body">{text}</div>
    </NodeViewWrapper>
  );
}
