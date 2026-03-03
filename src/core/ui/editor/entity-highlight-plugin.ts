import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { EditorView } from "@tiptap/pm/view";
import type { EditorState, Transaction } from "@tiptap/pm/state";

export interface HighlightEntity {
  id: string;
  name: string;
  color: string;
  label?: string; // e.g. "등장인물" — shown in hover tooltip
}

export interface EntityHighlightPluginOptions {
  onEntityClick: (entityId: string) => void;
}

interface PluginState {
  entities: HighlightEntity[];
  decorations: DecorationSet;
}

const PLUGIN_KEY = new PluginKey<PluginState>("entityHighlight");

/** Escape regex special characters in a string. */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildDecorations(
  doc: EditorState["doc"],
  entities: HighlightEntity[],
): DecorationSet {
  if (entities.length === 0) return DecorationSet.empty;

  // Sort by name length desc (longest first to avoid prefix collisions)
  const sorted = [...entities].sort((a, b) => b.name.length - a.name.length);

  // Build a single regex with alternation
  const pattern = sorted.map((e) => escapeRegex(e.name)).join("|");
  if (pattern.length === 0) return DecorationSet.empty;

  const regex = new RegExp(`(${pattern})`, "g");

  // Map name → entity for fast lookup
  const entityByName = new Map<string, HighlightEntity>();
  for (const entity of sorted) {
    if (!entityByName.has(entity.name)) {
      entityByName.set(entity.name, entity);
    }
  }

  const decorations: Decoration[] = [];

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;

    regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(node.text)) !== null) {
      const matchedText = match[0];
      const entity = entityByName.get(matchedText);
      if (!entity) continue;

      const from = pos + match.index;
      const to = from + matchedText.length;

      const tooltip = entity.label
        ? `${entity.name} · ${entity.label}`
        : entity.name;

      decorations.push(
        Decoration.inline(from, to, {
          class: "ent",
          style: `--ec: ${entity.color}`,
          title: tooltip,
          "data-entity-id": entity.id,
        }),
      );
    }
  });

  return DecorationSet.create(doc, decorations);
}

/** Per-view debounce timers to avoid cross-view interference when multiple editors coexist. */
const debounceTimers = new WeakMap<EditorView, ReturnType<typeof setTimeout>>();

function clearViewTimer(view: EditorView): void {
  const timer = debounceTimers.get(view);
  if (timer) {
    clearTimeout(timer);
    debounceTimers.delete(view);
  }
}

export function createEntityHighlightPlugin(
  options: EntityHighlightPluginOptions,
): Plugin {
  return new Plugin<PluginState>({
    key: PLUGIN_KEY,
    state: {
      init(): PluginState {
        return { entities: [], decorations: DecorationSet.empty };
      },
      apply(
        tr: Transaction,
        prev: PluginState,
      ): PluginState {
        // Check for entity update via meta
        const meta = tr.getMeta(PLUGIN_KEY) as
          | { entities: HighlightEntity[] }
          | undefined;

        if (meta?.entities) {
          return {
            entities: meta.entities,
            decorations: buildDecorations(tr.doc, meta.entities),
          };
        }

        // If doc changed, remap positions immediately (rebuild is scheduled by view.update)
        if (tr.docChanged && prev.entities.length > 0) {
          return {
            entities: prev.entities,
            decorations: prev.decorations.map(tr.mapping, tr.doc),
          };
        }

        return prev;
      },
    },
    props: {
      decorations(state: EditorState): DecorationSet {
        return PLUGIN_KEY.getState(state)?.decorations ?? DecorationSet.empty;
      },
      handleClick(_view: EditorView, _pos: number, event: MouseEvent): boolean {
        const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
          "[data-entity-id]",
        );
        if (!target) return false;

        const entityId = target.dataset.entityId;
        if (entityId) {
          options.onEntityClick(entityId);
          return true;
        }
        return false;
      },
    },
    // Rebuild decorations on doc changes so newly typed entity names get highlighted
    view(editorView: EditorView) {
      return {
        update(view: EditorView, prevState: EditorState) {
          if (view.state.doc.eq(prevState.doc)) return;
          const pluginState = PLUGIN_KEY.getState(view.state);
          if (!pluginState || pluginState.entities.length === 0) return;
          // Debounced rebuild — avoids per-keystroke cost
          setHighlightEntities(view, pluginState.entities);
        },
        destroy() {
          clearViewTimer(editorView);
        },
      };
    },
  });
}

/**
 * Updates the set of highlighted entities. Triggers a decoration rebuild
 * with debounce (100ms) when called repeatedly.
 */
export function setHighlightEntities(
  view: EditorView,
  entities: HighlightEntity[],
): void {
  clearViewTimer(view);

  debounceTimers.set(
    view,
    setTimeout(() => {
      debounceTimers.delete(view);
      const tr = view.state.tr.setMeta(PLUGIN_KEY, { entities });
      view.dispatch(tr);
    }, 100),
  );
}

/** Immediately update entities without debounce (for initial load). */
export function setHighlightEntitiesImmediate(
  view: EditorView,
  entities: HighlightEntity[],
): void {
  clearViewTimer(view);
  const tr = view.state.tr.setMeta(PLUGIN_KEY, { entities });
  view.dispatch(tr);
}

/** Get the plugin key for external use (e.g., testing). */
export { PLUGIN_KEY as entityHighlightPluginKey };
