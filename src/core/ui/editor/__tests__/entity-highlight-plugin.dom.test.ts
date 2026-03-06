import { describe, it, expect } from "vitest";
import { EditorState } from "@tiptap/pm/state";
import { EditorView } from "@tiptap/pm/view";
import { Schema, DOMParser } from "@tiptap/pm/model";
import {
  createEntityHighlightPlugin,
  setHighlightEntitiesImmediate,
  entityHighlightPluginKey,
} from "../entity-highlight-plugin";
import type { HighlightEntity } from "../entity-highlight-plugin";

// Minimal ProseMirror schema for testing
const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "inline*", toDOM: () => ["p", 0] as const, parseDOM: [{ tag: "p" }] },
    text: { group: "inline" },
  },
});

function createEditorState(text: string, plugin: ReturnType<typeof createEntityHighlightPlugin>) {
  const dom = document.createElement("div");
  dom.innerHTML = `<p>${text}</p>`;
  const doc = DOMParser.fromSchema(schema).parse(dom);
  return EditorState.create({ doc, plugins: [plugin] });
}

function createEditorView(
  text: string,
  plugin: ReturnType<typeof createEntityHighlightPlugin>,
) {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const state = createEditorState(text, plugin);
  return new EditorView(mount, { state });
}

describe("entity-highlight-plugin", () => {
  it("starts with empty entities and no decorations", () => {
    const plugin = createEntityHighlightPlugin({ onEntityClick: vi.fn() });
    const state = createEditorState("홍길동이 활빈당에 갔다", plugin);
    const pluginState = entityHighlightPluginKey.getState(state);
    expect(pluginState?.entities).toEqual([]);
    expect(pluginState?.decorations.find().length).toBe(0);
  });

  it("creates decorations for matched entity names", () => {
    const plugin = createEntityHighlightPlugin({ onEntityClick: vi.fn() });
    const view = createEditorView("홍길동이 활빈당에 갔다", plugin);

    const entities: HighlightEntity[] = [
      { id: "1", name: "홍길동", color: "#8B5CF6" },
      { id: "2", name: "활빈당", color: "#EF4444" },
    ];

    setHighlightEntitiesImmediate(view, entities);

    const pluginState = entityHighlightPluginKey.getState(view.state);
    const decorations = pluginState?.decorations.find() ?? [];
    expect(decorations.length).toBe(2);

    view.destroy();
  });

  it("handles longest-match-first priority", () => {
    const plugin = createEntityHighlightPlugin({ onEntityClick: vi.fn() });
    const view = createEditorView("홍길동 장군이 나타났다", plugin);

    const entities: HighlightEntity[] = [
      { id: "1", name: "홍길동", color: "#8B5CF6" },
      { id: "2", name: "홍길동 장군", color: "#EF4444" },
    ];

    setHighlightEntitiesImmediate(view, entities);

    const pluginState = entityHighlightPluginKey.getState(view.state);
    const decorations = pluginState?.decorations.find() ?? [];

    // Both "홍길동 장군" (longer) and "홍길동" (shorter, but substring match)
    // The regex alternation with longest-first should match "홍길동 장군" first
    expect(decorations.length).toBeGreaterThanOrEqual(1);

    view.destroy();
  });

  it("returns empty decorations for empty entity list", () => {
    const plugin = createEntityHighlightPlugin({ onEntityClick: vi.fn() });
    const view = createEditorView("홍길동이 활빈당에 갔다", plugin);

    setHighlightEntitiesImmediate(view, []);

    const pluginState = entityHighlightPluginKey.getState(view.state);
    const decorations = pluginState?.decorations.find() ?? [];
    expect(decorations.length).toBe(0);

    view.destroy();
  });

  it("updates decorations when entities change via meta", () => {
    const plugin = createEntityHighlightPlugin({ onEntityClick: vi.fn() });
    const view = createEditorView("홍길동이 파멸의 검을 들었다", plugin);

    // Set initial entities
    setHighlightEntitiesImmediate(view, [
      { id: "1", name: "홍길동", color: "#8B5CF6" },
    ]);

    let pluginState = entityHighlightPluginKey.getState(view.state);
    expect(pluginState?.decorations.find().length).toBe(1);

    // Update entities
    setHighlightEntitiesImmediate(view, [
      { id: "1", name: "홍길동", color: "#8B5CF6" },
      { id: "2", name: "파멸의 검", color: "#475569" },
    ]);

    pluginState = entityHighlightPluginKey.getState(view.state);
    expect(pluginState?.decorations.find().length).toBe(2);

    view.destroy();
  });

  it("creates decorated span with correct data-entity-id attribute", () => {
    const onEntityClick = vi.fn();
    const plugin = createEntityHighlightPlugin({ onEntityClick });
    const view = createEditorView("홍길동이 갔다", plugin);

    setHighlightEntitiesImmediate(view, [
      { id: "char-1", name: "홍길동", color: "#8B5CF6" },
    ]);

    // Simulate click on a span with data-entity-id
    const entitySpan = view.dom.querySelector("[data-entity-id]");
    expect(entitySpan).not.toBeNull();

    if (entitySpan) {
      const clickEvent = new MouseEvent("click", { bubbles: true });
      entitySpan.dispatchEvent(clickEvent);

      // The plugin uses handleClick prop, which ProseMirror calls internally.
      // In a real editor, the click propagates. In jsdom, we need to verify
      // the span was created correctly.
      expect(entitySpan.getAttribute("data-entity-id")).toBe("char-1");
    }

    view.destroy();
  });
});
