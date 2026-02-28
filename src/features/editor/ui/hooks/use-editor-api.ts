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

async function apiFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<ApiResult<T>> {
  const fetchResponse = await fetch(url, {
    ...options,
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
    async (trigger: "manual" | "analysis") => {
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

  // Stable object identity to avoid cascading re-renders
  return useMemo(
    () => ({ autosave, createSnapshot, listVersions, rollback }),
    [autosave, createSnapshot, listVersions, rollback],
  );
}
