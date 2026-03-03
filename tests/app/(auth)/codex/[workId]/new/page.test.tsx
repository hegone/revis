import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ workId: "work-1" }),
}));

const mockAddToast = vi.fn();
vi.mock("@/core/ui/toast", () => ({
  useToast: () => ({ addToast: mockAddToast }),
}));

const mockLoggerWarn = vi.fn();
const mockLoggerError = vi.fn();
vi.mock("@/core/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: (...args: unknown[]) => mockLoggerWarn(...args),
    error: (...args: unknown[]) => mockLoggerError(...args),
  },
}));

vi.mock("@/features/codex/ui/components/quick-create-modal", () => ({
  QuickCreateModal: () => null,
}));

const mockListPresetsAction = vi.fn();
const mockListCodexEntriesAction = vi.fn();
const mockCreateCodexEntryAction = vi.fn();
const mockCreateEntryLinkAction = vi.fn();
vi.mock("@/features/codex/actions", () => ({
  listPresetsAction: (...args: unknown[]) => mockListPresetsAction(...args),
  listCodexEntriesAction: (...args: unknown[]) => mockListCodexEntriesAction(...args),
  createCodexEntryAction: (...args: unknown[]) => mockCreateCodexEntryAction(...args),
  createEntryLinkAction: (...args: unknown[]) => mockCreateEntryLinkAction(...args),
}));

import NewCodexEntryPage from "../../../../../../app/(auth)/codex/[workId]/new/page";

describe("NewCodexEntryPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListPresetsAction.mockResolvedValue({ success: true, data: { presets: [] } });
    mockListCodexEntriesAction.mockResolvedValue({ success: true, data: { entries: [] } });
  });

  it("does not throw when relationship preload actions reject", async () => {
    mockListPresetsAction.mockRejectedValueOnce(new Error("network"));
    mockListCodexEntriesAction.mockRejectedValueOnce(new Error("network"));

    render(<NewCodexEntryPage />);

    await waitFor(() => {
      expect(mockLoggerWarn).toHaveBeenCalled();
    });
  });

  it("resets creating and shows toast when createCodexEntryAction throws", async () => {
    mockCreateCodexEntryAction.mockRejectedValueOnce(new Error("network"));

    render(<NewCodexEntryPage />);

    fireEvent.click(screen.getByText("등장인물"));
    fireEvent.change(screen.getByLabelText("이름"), { target: { value: "홍길동" } });
    fireEvent.click(screen.getByRole("button", { name: "등록하기" }));

    await waitFor(() => {
      expect(mockAddToast).toHaveBeenCalledWith("설정 생성 중 오류가 발생했습니다.", "error");
    });
    expect(screen.queryByText("설정을 생성하는 중...")).not.toBeInTheDocument();
  });
});

