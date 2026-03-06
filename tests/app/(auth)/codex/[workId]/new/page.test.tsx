import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ workId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d" }),
  notFound: () => { throw new Error("notFound"); },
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

vi.mock("@/core/auth/auth-session", () => ({
  requireAuthWithClient: vi.fn().mockResolvedValue({
    user: { id: "user-1" },
    supabaseClient: {},
  }),
}));

vi.mock("@/features/works/services/works-service", () => ({
  getWorkForUser: vi.fn().mockResolvedValue({
    success: true,
    data: { work: { id: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d", title: "테스트 작품" } },
  }),
}));

vi.mock("@/features/codex/ui/components/quick-create-modal", () => ({
  QuickCreateModal: () => null,
}));

const mockListCodexEntriesAction = vi.fn();
const mockCreateCodexEntryAction = vi.fn();
const mockCreateEntryLinkAction = vi.fn();
const mockQuickCreateEntryAction = vi.fn();
vi.mock("@/features/codex/actions", () => ({
  listCodexEntriesAction: (...args: unknown[]) => mockListCodexEntriesAction(...args),
  createCodexEntryAction: (...args: unknown[]) => mockCreateCodexEntryAction(...args),
  createEntryLinkAction: (...args: unknown[]) => mockCreateEntryLinkAction(...args),
  quickCreateEntryAction: (...args: unknown[]) => mockQuickCreateEntryAction(...args),
}));

import NewCodexEntryPage from "../../../../../../app/(auth)/codex/[workId]/new/page";

describe("NewCodexEntryPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListCodexEntriesAction.mockResolvedValue({ success: true, data: { entries: [] } });
  });

  it("does not throw when relationship preload actions reject", async () => {
    mockListCodexEntriesAction.mockRejectedValueOnce(new Error("network"));

    const element = await NewCodexEntryPage({ params: Promise.resolve({ workId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d" }) });
    render(element);

    await waitFor(() => {
      expect(mockLoggerWarn).toHaveBeenCalled();
    });
  });

  it("resets creating and shows toast when createCodexEntryAction throws", async () => {
    mockCreateCodexEntryAction.mockRejectedValueOnce(new Error("network"));

    const element = await NewCodexEntryPage({ params: Promise.resolve({ workId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d" }) });
    render(element);

    fireEvent.click(screen.getByText("등장인물"));
    fireEvent.change(screen.getByPlaceholderText(/이름을 입력하세요/), { target: { value: "홍길동" } });
    fireEvent.click(screen.getByRole("button", { name: "등록하기" }));

    await waitFor(() => {
      expect(mockAddToast).toHaveBeenCalledWith("설정 생성 중 오류가 발생했습니다.", "error");
    });
    expect(screen.queryByText("설정을 생성하는 중...")).not.toBeInTheDocument();
  });

  it("shows work name in breadcrumb", async () => {
    const element = await NewCodexEntryPage({ params: Promise.resolve({ workId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d" }) });
    render(element);

    expect(screen.getByText("테스트 작품")).toBeInTheDocument();
  });

  it("renders category groups with section headers", async () => {
    const element = await NewCodexEntryPage({ params: Promise.resolve({ workId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d" }) });
    render(element);

    expect(screen.getByText("인물 · 세력")).toBeInTheDocument();
    expect(screen.getByText("세계 · 공간")).toBeInTheDocument();
    expect(screen.getByText("능력 · 사물")).toBeInTheDocument();
  });
});
