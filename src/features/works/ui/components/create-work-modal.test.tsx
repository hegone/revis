import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateWorkModal } from "@/features/works/ui/components/create-work-modal";

// Mock the server action
vi.mock("@/features/works/actions", () => ({
  createWorkAction: vi.fn(),
}));

describe("CreateWorkModal", () => {
  it("renders form fields when open", () => {
    render(<CreateWorkModal open onClose={() => {}} onCreated={() => {}} />);
    expect(screen.getByText("새 작품 만들기")).toBeInTheDocument();
    expect(screen.getByText("장르")).toBeInTheDocument();
  });

  it("disables submit when title is empty", () => {
    render(<CreateWorkModal open onClose={() => {}} onCreated={() => {}} />);
    const submitButton = screen.getByRole("button", { name: "작품 만들기" });
    expect(submitButton).toBeDisabled();
  });

  it("calls onClose when X button is clicked", async () => {
    const onClose = vi.fn();
    render(<CreateWorkModal open onClose={onClose} onCreated={() => {}} />);
    await userEvent.click(screen.getByLabelText("닫기"));
    expect(onClose).toHaveBeenCalled();
  });
});
