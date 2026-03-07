import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "../../../../../../app/api/works/[workId]/suggestions/route";
import { listPendingSuggestionsAction } from "@/features/codex/actions";

vi.mock("@/features/codex/actions", () => ({
  listPendingSuggestionsAction: vi.fn(),
}));

describe("GET /api/works/:workId/suggestions", () => {
  it("returns VALIDATION_ERROR when workId is invalid", async () => {
    const response = await GET(
      new Request("http://localhost:3000/api/works/not-a-uuid/suggestions") as unknown as NextRequest,
      {
        params: Promise.resolve({ workId: "not-a-uuid" }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "작품 ID 형식이 올바르지 않습니다.",
      },
    });
  });

  it("lists pending suggestions with an optional suggestionType filter", async () => {
    vi.mocked(listPendingSuggestionsAction).mockResolvedValue({
      success: true,
      data: {
        suggestions: [{ id: "suggestion-1", suggestionType: "new_entry" }],
      },
    } as never);

    const response = await GET(
      new Request(
        "http://localhost:3000/api/works/ecafba6f-f6a4-412c-a507-9de05804d6dc/suggestions?suggestionType=new_entry",
      ) as unknown as NextRequest,
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        }),
      },
    );
    const body = await response.json();

    expect(listPendingSuggestionsAction).toHaveBeenCalledWith({
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      suggestionType: "new_entry",
    });
    expect(response.status).toBe(200);
    expect(body).toEqual({
      data: {
        suggestions: [{ id: "suggestion-1", suggestionType: "new_entry" }],
      },
    });
  });
});
