import { render } from "@testing-library/react";

// Mock Tiptap to avoid jsdom contentEditable issues
vi.mock("@tiptap/react", () => ({
  useEditor: () => null,
  EditorContent: ({ editor }: { editor: unknown }) => (
    <div data-testid="editor-content" data-has-editor={String(!!editor)} />
  ),
}));

import { TiptapEditor } from "./tiptap-editor";

describe("TiptapEditor", () => {
  const defaultProps = {
    initialContent: null,
    fontFamily: "'Noto Sans KR', sans-serif",
    fontSize: 16,
    lineHeight: 2.15,
    textIndent: 0,
    textAlign: "left" as const,
    onUpdate: vi.fn(),
  };

  it("renders without crashing", () => {
    const { container } = render(<TiptapEditor {...defaultProps} />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it("applies font styles to wrapper div", () => {
    const { container } = render(
      <TiptapEditor
        {...defaultProps}
        fontFamily="'Noto Serif KR', serif"
        fontSize={18}
        lineHeight={2.5}
      />,
    );
    const wrapper = container.firstChild as HTMLElement;
    // jsdom normalizes single quotes to double quotes in style.fontFamily
    expect(wrapper.style.fontFamily).toBe("\"Noto Serif KR\", serif");
    expect(wrapper.style.fontSize).toBe("18px");
    expect(wrapper.style.lineHeight).toBe("2.5");
  });

  it("applies text indent when > 0", () => {
    const { container } = render(
      <TiptapEditor {...defaultProps} textIndent={20} />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.textIndent).toBe("20px");
  });

  it("does not apply text indent when 0", () => {
    const { container } = render(
      <TiptapEditor {...defaultProps} textIndent={0} />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.textIndent).toBe("");
  });
});
