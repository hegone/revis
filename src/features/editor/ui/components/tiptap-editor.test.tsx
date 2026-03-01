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
    paragraphSpacing: 0.5,
    smartQuotes: true,
    autoIndent: false,
    showParagraphMarks: false,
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

  it("sets CSS variable for text indent when autoIndent is on", () => {
    const { container } = render(
      <TiptapEditor {...defaultProps} textIndent={20} autoIndent={true} />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.getPropertyValue("--editor-text-indent")).toBe("20px");
  });

  it("sets CSS variable for text indent to 0 when autoIndent is off", () => {
    const { container } = render(
      <TiptapEditor {...defaultProps} textIndent={20} autoIndent={false} />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.getPropertyValue("--editor-text-indent")).toBe("0");
  });

  it("sets CSS variable for paragraph spacing", () => {
    const { container } = render(
      <TiptapEditor {...defaultProps} paragraphSpacing={1.2} />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(
      wrapper.style.getPropertyValue("--editor-paragraph-spacing"),
    ).toBe("1.2em");
  });

  it("adds show-paragraph-marks class when enabled", () => {
    const { container } = render(
      <TiptapEditor {...defaultProps} showParagraphMarks={true} />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.classList.contains("show-paragraph-marks")).toBe(true);
  });

  it("does not add show-paragraph-marks class when disabled", () => {
    const { container } = render(
      <TiptapEditor {...defaultProps} showParagraphMarks={false} />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.classList.contains("show-paragraph-marks")).toBe(false);
  });
});
