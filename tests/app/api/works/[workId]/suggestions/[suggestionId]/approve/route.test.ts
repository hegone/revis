import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "../../../../../../../../app/api/works/[workId]/suggestions/[suggestionId]/approve/route";
import { resolveSuggestionAction } from "@/features/codex/actions";

vi.mock("@/features/codex/actions", () => ({
  resolveSuggestionAction: vi.fn(),
}));

describe("POST /api/works/:workId/suggestions/:suggestionId/approve", () => {
  it("delegates to resolveSuggestionAction with approved resolution", async () => {
    vi.mocked(resolveSuggestionAction).mockResolvedValue({
      success: true,
      data: {
        suggestion: { id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef", status: "approved" },
      },
    } as never);

    const response = await POST(
      new Request("http://localhost:3000/api/works/w/suggestions/s/approve", {
        method: "POST",
      }) as unknown as NextRequest,
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );

    expect(resolveSuggestionAction).toHaveBeenCalledWith({
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      resolution: "approved",
    });
    expect(response.status).toBe(200);
  });
});
