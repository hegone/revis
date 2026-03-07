import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { PATCH, POST } from "../../../../../../../app/api/works/[workId]/suggestions/[suggestionId]/route";
import { logger } from "@/core/utils/logger";
import { resolveSuggestionAction } from "@/features/codex/actions";

vi.mock("@/features/codex/actions", () => ({
  resolveSuggestionAction: vi.fn(),
}));

vi.mock("@/core/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe("POST/PATCH /api/works/:workId/suggestions/:suggestionId", () => {
  it("returns VALIDATION_ERROR when POST body is not JSON", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/works/w/suggestions/s", {
        method: "POST",
        body: "not-json",
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "요청 본문 형식이 올바르지 않습니다.",
      },
    });
    expect(logger.warn).toHaveBeenCalledWith(
      "suggestions_route.parse_json_body.failed",
      expect.objectContaining({
        method: "POST",
      }),
      expect.any(SyntaxError),
    );
  });

  it("resolves approve/reject requests through resolveSuggestionAction", async () => {
    vi.mocked(resolveSuggestionAction).mockResolvedValue({
      success: true,
      data: {
        suggestion: { id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef", status: "approved" },
      },
    } as never);

    const response = await POST(
      new Request("http://localhost:3000/api/works/w/suggestions/s", {
        method: "POST",
        body: JSON.stringify({ resolution: "approved" }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );
    const body = await response.json();

    expect(resolveSuggestionAction).toHaveBeenCalledWith({
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      resolution: "approved",
    });
    expect(response.status).toBe(200);
    expect(body.data.suggestion.status).toBe("approved");
  });

  it("returns 409 when the suggestion is already resolved", async () => {
    vi.mocked(resolveSuggestionAction).mockResolvedValue({
      success: false,
      error: {
        code: "ALREADY_RESOLVED",
        message: "이미 처리된 제안입니다.",
      },
    });

    const response = await POST(
      new Request("http://localhost:3000/api/works/w/suggestions/s", {
        method: "POST",
        body: JSON.stringify({ resolution: "approved" }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body).toEqual({
      error: {
        code: "ALREADY_RESOLVED",
        message: "이미 처리된 제안입니다.",
      },
    });
  });

  it("resolves modify requests through resolveSuggestionAction", async () => {
    vi.mocked(resolveSuggestionAction).mockResolvedValue({
      success: true,
      data: {
        suggestion: { id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef", status: "modified" },
        entry: { id: "entry-1" },
      },
    } as never);

    const response = await PATCH(
      new Request("http://localhost:3000/api/works/w/suggestions/s", {
        method: "PATCH",
        body: JSON.stringify({ modifiedPayload: { description: "작가 수정본" } }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );
    const body = await response.json();

    expect(resolveSuggestionAction).toHaveBeenCalledWith({
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      suggestionId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      resolution: "modified",
      modifiedPayload: { description: "작가 수정본" },
    });
    expect(response.status).toBe(200);
    expect(body.data.suggestion.status).toBe("modified");
  });
});
