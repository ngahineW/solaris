import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

/**
 * Tirea slash command extension.
 *
 * Watches for `/` typed at the start of an empty line. Emits open /
 * filter / close events that the React layer renders as a menu and
 * dispatches command-runner callbacks against.
 *
 * Implemented as a thin ProseMirror plugin (rather than depending on
 * TipTap's Suggestion extension) so the menu is fully Tirea-styled
 * and we own every interaction detail.
 */

export interface SlashCommandHandlers {
  onOpen(coords: { left: number; top: number; bottom: number }): void;
  onUpdate(query: string, coords: { left: number; top: number; bottom: number }): void;
  onClose(): void;
}

const slashKey = new PluginKey('tirea-slash');

export const SlashCommand = Extension.create<SlashCommandHandlers>({
  name: 'slashCommand',
  addOptions() {
    return {
      onOpen: () => {},
      onUpdate: () => {},
      onClose: () => {},
    };
  },
  addProseMirrorPlugins() {
    const opts = this.options;
    return [
      new Plugin({
        key: slashKey,
        view() {
          return {
            update(view: EditorView) {
              const { state } = view;
              const { $from } = state.selection;
              const lineStart = $from.start();
              const text = $from.parent.textBetween(0, $from.parentOffset, undefined, '\n');
              const slash = text.lastIndexOf('/');
              if (slash < 0) {
                opts.onClose();
                return;
              }
              // Open only if the slash starts the line or follows whitespace.
              const before = text[slash - 1];
              if (slash !== 0 && before && !/\s/.test(before)) {
                opts.onClose();
                return;
              }
              const query = text.slice(slash + 1);
              if (/\s/.test(query)) {
                opts.onClose();
                return;
              }
              const coords = view.coordsAtPos(lineStart + slash);
              if (query === '') opts.onOpen(coords);
              else opts.onUpdate(query, coords);
            },
            destroy() {
              opts.onClose();
            },
          };
        },
      }),
    ];
  },
});
