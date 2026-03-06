import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { EditorToolbar } from "./editor-toolbar";
import { DEFAULT_DOCUMENT_SETTINGS } from "@/features/editor/types";

/** Creates a minimal mock of a Tiptap Editor for toolbar testing. */
function createMockEditor(activeStates: Record<string, boolean> = {}) {
  const chainResult = new Proxy(
    {},
    {
      // Every method on the chain returns the chain itself, except run()
      get(_target, prop) {
        if (prop === "run") return vi.fn();
        return () => chainResult;
      },
    },
  );

  return {
    isActive: vi.fn((nameOrAttrs: string | Record<string, string>) => {
      if (typeof nameOrAttrs === "string") {
        return activeStates[nameOrAttrs] ?? false;
      }
      // Handle { textAlign: 'left' } style queries
      const key = Object.entries(nameOrAttrs)
        .map(([k, v]) => `${k}:${v}`)
        .join(",");
      return activeStates[key] ?? false;
    }),
    chain: vi.fn(() => chainResult),
  };
}

function createDefaultProps(overrides: Partial<Parameters<typeof EditorToolbar>[0]> = {}) {
  return {
    editor: null,
    fontId: "noto-sans",
    fontSize: 16,
    documentSettings: { ...DEFAULT_DOCUMENT_SETTINGS },
    proofreadState: "idle" as const,
    proofreadWarningMessage: null,
    onFontChange: vi.fn(),
    onFontSizeChange: vi.fn(),
    onDocumentSettingsChange: vi.fn(),
    onExportTxt: vi.fn(),
    onRequestProofread: vi.fn(),
    ...overrides,
  };
}

describe("EditorToolbar", () => {
  it("renders all formatting button groups", () => {
    render(<EditorToolbar {...createDefaultProps()} />);

    expect(screen.getByLabelText("볼드")).toBeInTheDocument();
    expect(screen.getByLabelText("이탤릭")).toBeInTheDocument();
    expect(screen.getByLabelText("밑줄")).toBeInTheDocument();
    expect(screen.getByLabelText("취소선")).toBeInTheDocument();
    expect(screen.getByLabelText("왼쪽 정렬")).toBeInTheDocument();
    expect(screen.getByLabelText("가운데 정렬")).toBeInTheDocument();
    expect(screen.getByLabelText("오른쪽 정렬")).toBeInTheDocument();
    expect(screen.getByLabelText("가로줄")).toBeInTheDocument();
    expect(screen.getByLabelText("인용")).toBeInTheDocument();
    expect(screen.getByLabelText("교정 요청")).toBeInTheDocument();
  });

  it("renders the proofread warning message when provided", () => {
    render(
      <EditorToolbar
        {...createDefaultProps({
          proofreadWarningMessage:
            "3만자 이상은 교정 시간이 더 오래 걸릴 수 있어요.",
        })}
      />,
    );

    expect(
      screen.getByText("3만자 이상은 교정 시간이 더 오래 걸릴 수 있어요."),
    ).toBeInTheDocument();
  });

  it("fires onRequestProofread when the proofread button is clicked", async () => {
    const props = createDefaultProps();
    render(<EditorToolbar {...props} />);

    await userEvent.click(screen.getByLabelText("교정 요청"));

    expect(props.onRequestProofread).toHaveBeenCalledOnce();
  });

  it("shows active state for bold when editor reports bold is active", () => {
    const mockEditor = createMockEditor({ bold: true });
    // Cast to satisfy the Editor type constraint
    render(
      <EditorToolbar
        {...createDefaultProps({ editor: mockEditor as never })}
      />,
    );

    const boldButton = screen.getByLabelText("볼드");
    expect(boldButton.className).toContain("bg-coral-light");
    expect(boldButton.className).toContain("text-coral");
  });

  it("calls editor chain on bold button click", async () => {
    const mockEditor = createMockEditor();
    render(
      <EditorToolbar
        {...createDefaultProps({ editor: mockEditor as never })}
      />,
    );

    await userEvent.click(screen.getByLabelText("볼드"));
    expect(mockEditor.chain).toHaveBeenCalled();
  });

  it("opens font selector dropdown and shows fonts", async () => {
    render(<EditorToolbar {...createDefaultProps()} />);

    // The short font label should be visible
    expect(screen.getByText("본고딕")).toBeInTheDocument();

    await userEvent.click(screen.getByText("본고딕"));

    expect(screen.getByText("본고딕 (기본)")).toBeInTheDocument();
    expect(screen.getByText("본명조")).toBeInTheDocument();
    expect(screen.getByText("나눔명조")).toBeInTheDocument();
  });

  it("fires onFontChange when a font is selected", async () => {
    const props = createDefaultProps();
    render(<EditorToolbar {...props} />);

    await userEvent.click(screen.getByText("본고딕"));
    await userEvent.click(screen.getByText("본명조"));

    expect(props.onFontChange).toHaveBeenCalledWith("noto-serif");
  });

  it("opens font size dropdown and shows sizes", async () => {
    render(<EditorToolbar {...createDefaultProps()} />);

    // Current size shown
    expect(screen.getByText("16")).toBeInTheDocument();

    await userEvent.click(screen.getByText("16"));

    expect(screen.getByText("13px")).toBeInTheDocument();
    expect(screen.getByText("22px")).toBeInTheDocument();
  });

  it("fires onFontSizeChange when a size is selected", async () => {
    const props = createDefaultProps();
    render(<EditorToolbar {...props} />);

    await userEvent.click(screen.getByText("16"));
    await userEvent.click(screen.getByText("18px"));

    expect(props.onFontSizeChange).toHaveBeenCalledWith(18);
  });

  it("shows export dropdown with TXT active", async () => {
    render(<EditorToolbar {...createDefaultProps()} />);

    await userEvent.click(screen.getByText("내보내기"));

    expect(screen.getByText("텍스트 (.txt)")).toBeInTheDocument();
    expect(screen.getByText("워드 (.docx)")).toBeInTheDocument();
    expect(screen.getByText("한글 (.hwp)")).toBeInTheDocument();
    expect(screen.getByText("활성")).toBeInTheDocument();
  });

  it("fires onExportTxt when TXT export is clicked", async () => {
    const props = createDefaultProps();
    render(<EditorToolbar {...props} />);

    await userEvent.click(screen.getByText("내보내기"));
    await userEvent.click(screen.getByText("텍스트 (.txt)"));

    expect(props.onExportTxt).toHaveBeenCalledOnce();
  });

  it("opens document settings dropdown", async () => {
    render(<EditorToolbar {...createDefaultProps()} />);

    await userEvent.click(screen.getByText("설정"));

    expect(screen.getByText("문서 설정")).toBeInTheDocument();
    expect(screen.getByText("줄 간격")).toBeInTheDocument();
    expect(screen.getByText("문단 간격")).toBeInTheDocument();
    expect(screen.getByText("들여쓰기")).toBeInTheDocument();
    expect(screen.getByText("스마트 따옴표")).toBeInTheDocument();
    expect(screen.getByText("자동 들여쓰기")).toBeInTheDocument();
    expect(screen.getByText("문단 기호 표시")).toBeInTheDocument();
  });

  it("fires onDocumentSettingsChange when toggle is clicked", async () => {
    const props = createDefaultProps();
    render(<EditorToolbar {...props} />);

    await userEvent.click(screen.getByText("설정"));
    // Smart quotes is the first toggle switch — on by default, click to turn off
    const toggleSwitches = screen.getAllByRole("switch");
    await userEvent.click(toggleSwitches[0]);

    expect(props.onDocumentSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ smartQuotes: false }),
    );
  });
});
