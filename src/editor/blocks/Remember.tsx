import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewContent, type NodeViewProps } from '@tiptap/react';

/**
 * `/remember` — first-class block. The text inside this block is
 * captured as a candidate notebook bullet on entry-save (or
 * immediately if the user has opted into instant remember).
 *
 * Visually rendered as a starred quote so the user can see what
 * they've marked durable.
 */

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    remember: {
      setRemember: () => ReturnType;
      toggleRemember: () => ReturnType;
    };
  }
}

export const Remember = Node.create({
  name: 'remember',
  group: 'block',
  content: 'inline*',
  defining: true,
  addAttributes() {
    return {
      capturedAt: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'aside[data-type="remember"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['aside', mergeAttributes(HTMLAttributes, { 'data-type': 'remember' }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(RememberView);
  },
  addCommands() {
    return {
      setRemember:
        () =>
        ({ commands }) =>
          commands.setNode(this.name),
      toggleRemember:
        () =>
        ({ commands }) =>
          commands.toggleNode(this.name, 'paragraph'),
    };
  },
});

function RememberView(_props: NodeViewProps) {
  return (
    <NodeViewWrapper as="aside" className="tirea-remember">
      <span className="tirea-remember-mark" contentEditable={false}>
        ★
      </span>
      <NodeViewContent as="div" className="tirea-remember-body" />
    </NodeViewWrapper>
  );
}
