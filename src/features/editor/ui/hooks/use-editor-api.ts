"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import type {
  AutosavePayload,
  AutosaveResponse,
  VersionsListResponse,
} from "@/features/editor/types";

const BASE = "/api/works";

function episodePath(workId: string, episodeId: string) {
  return `${BASE}/${workId}/episodes/${episodeId}`;
}

interface ApiError {
  code: string;
  message: string;
}

export type ApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };

const FETCH_TIMEOUT_MS = 15_000;

async function apiFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const fetchResponse = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...options?.headers },
    });

    const body = await fetchResponse.json();

    if (!fetchResponse.ok) {
      return {
        success: false,
        error: body.error ?? {
          code: "UNKNOWN",
          message: "알 수 없는 오류가 발생했습니다.",
        },
      };
    }

    return { success: true, data: body.data as T };
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        success: false,
        error: { code: "TIMEOUT", message: "서버 응답 시간이 초과했습니다." },
      };
    }
    return {
      success: false,
      error: { code: "NETWORK_ERROR", message: "네트워크 연결을 확인해주세요." },
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function useEditorApi(workId: string, episodeId: string) {
  const workIdRef = useRef(workId);
  const episodeIdRef = useRef(episodeId);

  useEffect(() => {
    workIdRef.current = workId;
    episodeIdRef.current = episodeId;
  }, [workId, episodeId]);

  const autosave = useCallback(
    async (payload: AutosavePayload): Promise<ApiResult<AutosaveResponse>> => {
      return apiFetch<AutosaveResponse>(
        episodePath(workIdRef.current, episodeIdRef.current),
        {
          method: "PATCH",
          body: JSON.stringify({
            content_json: payload.contentJson,
            content_text: payload.contentText,
            writing_time_delta_seconds: payload.writingTimeDeltaSeconds,
            client_version: payload.clientVersion,
          }),
        },
      );
    },
    [],
  );

  const createSnapshot = useCallback(
    async (trigger: "manual" | "autosave" | "analysis") => {
      return apiFetch<{ version: number }>(
        `${episodePath(workIdRef.current, episodeIdRef.current)}/versions`,
        { method: "POST", body: JSON.stringify({ trigger }) },
      );
    },
    [],
  );

  const listVersions = useCallback(async () => {
    return apiFetch<VersionsListResponse>(
      `${episodePath(workIdRef.current, episodeIdRef.current)}/versions`,
    );
  }, []);

  const rollback = useCallback(async (targetVersionNo: number) => {
    return apiFetch<{ restored_version_no: number; new_version: number }>(
      `${episodePath(workIdRef.current, episodeIdRef.current)}/rollback`,
      {
        method: "POST",
        body: JSON.stringify({ target_version_no: targetVersionNo }),
      },
    );
  }, []);

  interface FreshEpisodeData {
    version: number;
    contentJson: unknown;
    contentText: string | null;
    title: string | null;
  }

  const fetchFreshEpisode = useCallback(async (): Promise<ApiResult<FreshEpisodeData>> => {
    return apiFetch<{ episode: Record<string, unknown> }>(
      episodePath(workIdRef.current, episodeIdRef.current),
      { cache: "no-store" },
    ).then((fetchResult) => {
      if (!fetchResult.success) return fetchResult;
      const ep = fetchResult.data.episode;
      return {
        success: true,
        data: {
          version: ep.version as number,
          contentJson: ep.contentJson,
          contentText: (ep.contentText as string) ?? null,
          title: (ep.title as string) ?? null,
        },
      };
    });
  }, []);

  // Stable object identity to avoid cascading re-renders
  return useMemo(
    () => ({ autosave, createSnapshot, listVersions, rollback, fetchFreshEpisode }),
    [autosave, createSnapshot, listVersions, rollback, fetchFreshEpisode],
  );
}
