import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError, requireAuthWithClient } from "@/core/auth/auth-session";
import {
  applyAllCorrectionsAction,
  applyCorrectionAction,
  getProofreadJobAction,
  requestProofreadAction,
} from "@/features/proofread/actions";
import {
  getProofreadJobForUser,
  requestProofreadForEpisode,
} from "@/features/proofread/services/proofread-service";
import {
  applyAllCorrectionsForUser,
  applyCorrectionForUser,
} from "@/features/proofread/services/correction-applier";

vi.mock("@/core/auth/auth-session", () => ({
  requireAuthWithClient: vi.fn(),
  AuthError: class extends Error {
    code: "UNAUTHORIZED";
    status: number;

    constructor(code: "UNAUTHORIZED", status: number, message: string) {
      super(message);
      this.code = code;
      this.status = status;
    }
  },
}));

vi.mock("@/features/proofread/services/proofread-service", () => ({
  requestProofreadForEpisode: vi.fn(),
  getProofreadJobForUser: vi.fn(),
}));

vi.mock("@/features/proofread/services/correction-applier", () => ({
  applyCorrectionForUser: vi.fn(),
  applyAllCorrectionsForUser: vi.fn(),
}));

vi.mock("@/core/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe("proofread actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuthWithClient).mockResolvedValue({
      supabaseClient: {} as never,
      user: {
        id: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
        email: "test@example.com",
      },
    });
  });

  it("returns VALIDATION_ERROR when request input is invalid", async () => {
    const result = await requestProofreadAction({
      workId: "not-a-uuid",
      episodeId: "also-invalid",
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "작품 ID 형식이 올바르지 않습니다.",
      },
    });
  });

  it("returns UNAUTHORIZED when auth is missing", async () => {
    vi.mocked(requireAuthWithClient).mockRejectedValue(
      new AuthError("UNAUTHORIZED", 401, "인증이 필요합니다"),
    );

    const result = await requestProofreadAction({
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "인증이 필요합니다",
      },
    });
  });

  it("passes request payload through to the service", async () => {
    vi.mocked(requestProofreadForEpisode).mockResolvedValue({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [],
        chunkCount: 1,
      },
    });

    const result = await requestProofreadAction({
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
    });

    expect(result).toEqual({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [],
        chunkCount: 1,
      },
    });
  });

  it("passes get-job payload through to the service", async () => {
    vi.mocked(getProofreadJobForUser).mockResolvedValue({
      success: true,
      data: {
        job: {
          id: "a566223d-db79-4d72-a447-963acb6d8f81",
          type: "proofread",
          status: "completed",
          result: {
            corrections: [],
            skipped: [],
            stats: {
              totalErrors: 0,
              totalSuggestions: 0,
              totalSkipped: 0,
            },
          },
        } as never,
      },
    });

    const result = await getProofreadJobAction({
      jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
    });

    expect(result).toEqual({
      success: true,
      data: {
        job: expect.objectContaining({
          id: "a566223d-db79-4d72-a447-963acb6d8f81",
        }),
      },
    });
  });

  it("passes single-apply payload through to the service", async () => {
    vi.mocked(applyCorrectionForUser).mockResolvedValue({
      success: true,
      data: {
        version: 5,
        appliedCount: 1,
      },
    });

    const result = await applyCorrectionAction({
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
      correctionId: "corr-1",
    });

    expect(result).toEqual({
      success: true,
      data: {
        version: 5,
        appliedCount: 1,
      },
    });
  });

  it("passes apply-all payload through to the service", async () => {
    vi.mocked(applyAllCorrectionsForUser).mockResolvedValue({
      success: true,
      data: {
        version: 6,
        appliedCount: 2,
      },
    });

    const result = await applyAllCorrectionsAction({
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
    });

    expect(result).toEqual({
      success: true,
      data: {
        version: 6,
        appliedCount: 2,
      },
    });
  });
});
