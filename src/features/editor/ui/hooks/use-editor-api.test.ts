import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEditorApi } from "./use-editor-api";

const WORK_ID = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
const EPISODE_ID = "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef";

function mockFetchResponse(status: number, body: unknown) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe("useEditorApi", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("autosave", () => {
    it("returns success with savedAt and version on 200", async () => {
      const fetchMock = mockFetchResponse(200, {
        data: { savedAt: "2026-02-28T12:00:00Z", version: 5 },
      });
      vi.stubGlobal("fetch", fetchMock);

      const { result } = renderHook(() =>
        useEditorApi(WORK_ID, EPISODE_ID),
      );

      let autosaveResult: unknown;
      await act(async () => {
        autosaveResult = await result.current.autosave({
          contentJson: { type: "doc" },
          contentText: "테스트 내용",
          writingTimeDeltaSeconds: 30,
          clientVersion: 4,
        });
      });

      expect(autosaveResult).toEqual({
        success: true,
        data: { savedAt: "2026-02-28T12:00:00Z", version: 5 },
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `/api/works/${WORK_ID}/episodes/${EPISODE_ID}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({
            content_json: { type: "doc" },
            content_text: "테스트 내용",
            writing_time_delta_seconds: 30,
            client_version: 4,
          }),
        }),
      );
    });

    it("returns CONCURRENT_UPDATE error on 409", async () => {
      vi.stubGlobal(
        "fetch",
        mockFetchResponse(409, {
          error: {
            code: "CONCURRENT_UPDATE",
            message: "회차가 다른 요청에서 먼저 저장되었습니다.",
          },
        }),
      );

      const { result } = renderHook(() =>
        useEditorApi(WORK_ID, EPISODE_ID),
      );

      let autosaveResult: unknown;
      await act(async () => {
        autosaveResult = await result.current.autosave({
          contentJson: { type: "doc" },
          contentText: "테스트",
          writingTimeDeltaSeconds: 10,
          clientVersion: 3,
        });
      });

      expect(autosaveResult).toEqual({
        success: false,
        error: {
          code: "CONCURRENT_UPDATE",
          message: "회차가 다른 요청에서 먼저 저장되었습니다.",
        },
      });
    });

    it("returns NOT_FOUND error on 404", async () => {
      vi.stubGlobal(
        "fetch",
        mockFetchResponse(404, {
          error: {
            code: "NOT_FOUND",
            message: "회차를 찾을 수 없습니다.",
          },
        }),
      );

      const { result } = renderHook(() =>
        useEditorApi(WORK_ID, EPISODE_ID),
      );

      let autosaveResult: unknown;
      await act(async () => {
        autosaveResult = await result.current.autosave({
          contentJson: { type: "doc" },
          contentText: "테스트",
          writingTimeDeltaSeconds: 5,
          clientVersion: 1,
        });
      });

      expect(autosaveResult).toEqual({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      });
    });

    it("returns fallback error when response has no error body", async () => {
      vi.stubGlobal(
        "fetch",
        mockFetchResponse(500, {}),
      );

      const { result } = renderHook(() =>
        useEditorApi(WORK_ID, EPISODE_ID),
      );

      let autosaveResult: unknown;
      await act(async () => {
        autosaveResult = await result.current.autosave({
          contentJson: { type: "doc" },
          contentText: "테스트",
          writingTimeDeltaSeconds: 5,
          clientVersion: 1,
        });
      });

      expect(autosaveResult).toEqual({
        success: false,
        error: {
          code: "UNKNOWN",
          message: "알 수 없는 오류가 발생했습니다.",
        },
      });
    });
  });

  describe("createSnapshot", () => {
    it("sends POST to versions endpoint with trigger", async () => {
      const fetchMock = mockFetchResponse(201, {
        data: { versionNo: 5, createdAt: "2026-02-28T12:00:00Z" },
      });
      vi.stubGlobal("fetch", fetchMock);

      const { result } = renderHook(() =>
        useEditorApi(WORK_ID, EPISODE_ID),
      );

      await act(async () => {
        await result.current.createSnapshot("manual");
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `/api/works/${WORK_ID}/episodes/${EPISODE_ID}/versions`,
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ trigger: "manual" }),
        }),
      );
    });
  });

  describe("listVersions", () => {
    it("sends GET to versions endpoint", async () => {
      const fetchMock = mockFetchResponse(200, {
        data: [
          { versionNo: 1, createdAt: "2026-02-28T10:00:00Z" },
          { versionNo: 2, createdAt: "2026-02-28T11:00:00Z" },
        ],
      });
      vi.stubGlobal("fetch", fetchMock);

      const { result } = renderHook(() =>
        useEditorApi(WORK_ID, EPISODE_ID),
      );

      let listResult: unknown;
      await act(async () => {
        listResult = await result.current.listVersions();
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `/api/works/${WORK_ID}/episodes/${EPISODE_ID}/versions`,
        expect.objectContaining({
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(listResult).toEqual({
        success: true,
        data: [
          { versionNo: 1, createdAt: "2026-02-28T10:00:00Z" },
          { versionNo: 2, createdAt: "2026-02-28T11:00:00Z" },
        ],
      });
    });
  });

  describe("rollback", () => {
    it("sends POST to rollback endpoint with target version", async () => {
      const fetchMock = mockFetchResponse(200, {
        data: { version: 3 },
      });
      vi.stubGlobal("fetch", fetchMock);

      const { result } = renderHook(() =>
        useEditorApi(WORK_ID, EPISODE_ID),
      );

      await act(async () => {
        await result.current.rollback(2);
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `/api/works/${WORK_ID}/episodes/${EPISODE_ID}/rollback`,
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ target_version_no: 2 }),
        }),
      );
    });
  });

  describe("ref stability", () => {
    it("uses latest workId and episodeId via refs", async () => {
      const fetchMock = mockFetchResponse(200, {
        data: { savedAt: "2026-02-28T12:00:00Z", version: 2 },
      });
      vi.stubGlobal("fetch", fetchMock);

      const { result, rerender } = renderHook(
        ({ workId, episodeId }) => useEditorApi(workId, episodeId),
        { initialProps: { workId: WORK_ID, episodeId: EPISODE_ID } },
      );

      const newEpisodeId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
      rerender({ workId: WORK_ID, episodeId: newEpisodeId });

      await act(async () => {
        await result.current.autosave({
          contentJson: { type: "doc" },
          contentText: "변경된 회차",
          writingTimeDeltaSeconds: 10,
          clientVersion: 1,
        });
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `/api/works/${WORK_ID}/episodes/${newEpisodeId}`,
        expect.anything(),
      );
    });
  });
});
