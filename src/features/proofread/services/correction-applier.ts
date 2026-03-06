import type { ActionResult, ApiError } from "@/core/types/api-error";
import type { Correction } from "@/core/types/proofread";
import { computeEditorCharCounts } from "@/core/utils/text-metrics";
import { logger } from "@/core/utils/logger";
import {
  proofreadRepository as defaultProofreadRepository,
  type ProofreadRepository,
} from "@/features/proofread/data/proofread-repository";
import {
  buildProofreadInputHash,
  getProofreadJobForUser,
  type ProofreadJobResult,
  type ProofreadServiceContext,
} from "@/features/proofread/services/proofread-service";

type ProseMirrorNode = {
  type?: string;
  text?: string;
  marks?: unknown[];
  attrs?: Record<string, unknown>;
  content?: ProseMirrorNode[];
  [key: string]: unknown;
};

type ReplacementState = {
  startOffset: number;
  endOffset: number;
  replacement: string;
  inserted: boolean;
  marksForReplacement?: unknown[];
  cursor: number;
};

type ApplyCorrectionParams = {
  workId: string;
  episodeId: string;
  jobId: string;
  correctionId: string;
  suggestion?: string;
};

type ApplyAllCorrectionsParams = {
  workId: string;
  episodeId: string;
  jobId: string;
};

type ResolvedCorrection = Correction & {
  appliedSuggestion: string;
};

function getJobCorrectionOrError(
  job: ProofreadJobResult,
  correctionId: string,
  suggestion?: string,
): { correction: ResolvedCorrection } | { error: ApiError } {
  const correction = job.result?.corrections.find((entry) => entry.id === correctionId);
  if (!correction) {
    return {
      error: {
        code: "NOT_FOUND",
        message: "교정 항목을 찾을 수 없습니다.",
      },
    };
  }

  return {
    correction: {
      ...correction,
      appliedSuggestion: suggestion ?? correction.suggestion,
    },
  };
}

function computeParagraphStartOffsets(contentText: string): number[] {
  const paragraphs = contentText.split("\n");
  const offsets: number[] = [];
  let cursor = 0;
  for (const paragraph of paragraphs) {
    offsets.push(cursor);
    cursor += paragraph.length + 1;
  }
  return offsets;
}

function applyCorrectionToText(
  contentText: string,
  correction: ResolvedCorrection,
): { updatedText: string } | { error: ApiError } {
  const paragraphs = contentText.split("\n");
  const paragraph = paragraphs[correction.location.paragraphIndex];
  if (paragraph === undefined) {
    return {
      error: {
        code: "STALE_CORRECTION",
        message: "교정 좌표가 현재 원고와 일치하지 않습니다.",
      },
    };
  }

  const originalText = paragraph.slice(
    correction.location.startOffset,
    correction.location.endOffset,
  );
  if (originalText !== correction.original) {
    return {
      error: {
        code: "STALE_CORRECTION",
        message: "교정 대상 텍스트가 이미 변경되었습니다. 새로 교정을 실행해주세요.",
      },
    };
  }

  const paragraphOffsets = computeParagraphStartOffsets(contentText);
  const absoluteStart =
    paragraphOffsets[correction.location.paragraphIndex] +
    correction.location.startOffset;
  const absoluteEnd =
    paragraphOffsets[correction.location.paragraphIndex] +
    correction.location.endOffset;

  return {
    updatedText:
      contentText.slice(0, absoluteStart) +
      correction.appliedSuggestion +
      contentText.slice(absoluteEnd),
  };
}

function rebuildTextNode(
  node: ProseMirrorNode,
  state: ReplacementState,
): ProseMirrorNode[] {
  const text = typeof node.text === "string" ? node.text : "";
  const nodeStart = state.cursor;
  const nodeEnd = nodeStart + text.length;
  state.cursor = nodeEnd;
  const isInsertion = state.startOffset === state.endOffset;

  if (isInsertion) {
    if (state.inserted || state.startOffset < nodeStart || state.startOffset > nodeEnd) {
      return [node];
    }

    const insertOffset = state.startOffset - nodeStart;
    const nextNodes: ProseMirrorNode[] = [];

    if (insertOffset > 0) {
      nextNodes.push({
        ...node,
        text: text.slice(0, insertOffset),
      });
    }

    state.inserted = true;
    state.marksForReplacement = node.marks;
    if (state.replacement.length > 0) {
      nextNodes.push({
        ...node,
        text: state.replacement,
        ...(state.marksForReplacement ? { marks: state.marksForReplacement } : {}),
      });
    }

    if (insertOffset < text.length) {
      nextNodes.push({
        ...node,
        text: text.slice(insertOffset),
      });
    }

    return nextNodes.filter((entry) => typeof entry.text !== "string" || entry.text.length > 0);
  }

  if (nodeEnd <= state.startOffset || nodeStart >= state.endOffset) {
    return [node];
  }

  const overlapStart = Math.max(state.startOffset, nodeStart);
  const overlapEnd = Math.min(state.endOffset, nodeEnd);
  const beforeLength = overlapStart - nodeStart;
  const afterLength = nodeEnd - overlapEnd;
  const nextNodes: ProseMirrorNode[] = [];

  if (beforeLength > 0) {
    nextNodes.push({
      ...node,
      text: text.slice(0, beforeLength),
    });
  }

  if (!state.inserted) {
    state.inserted = true;
    state.marksForReplacement = node.marks;
    if (state.replacement.length > 0) {
      nextNodes.push({
        ...node,
        text: state.replacement,
        ...(state.marksForReplacement ? { marks: state.marksForReplacement } : {}),
      });
    }
  }

  if (afterLength > 0) {
    nextNodes.push({
      ...node,
      text: text.slice(text.length - afterLength),
    });
  }

  return nextNodes.filter((entry) => typeof entry.text !== "string" || entry.text.length > 0);
}

function rebuildNodeWithReplacement(
  node: ProseMirrorNode,
  state: ReplacementState,
): ProseMirrorNode[] {
  if (typeof node.text === "string") {
    return rebuildTextNode(node, state);
  }

  if (!Array.isArray(node.content)) {
    return [node];
  }

  const nextContent = node.content.flatMap((child) =>
    rebuildNodeWithReplacement(child, state),
  );

  return [
    {
      ...node,
      content: nextContent,
    },
  ];
}

function applyCorrectionToContentJson(
  contentJson: unknown,
  correction: ResolvedCorrection,
): { updatedContentJson: unknown } | { error: ApiError } {
  if (
    typeof contentJson !== "object" ||
    contentJson === null ||
    !("content" in contentJson) ||
    !Array.isArray((contentJson as { content?: unknown }).content)
  ) {
    return {
      error: {
        code: "INVALID_EPISODE_CONTENT",
        message: "회차 편집 데이터가 비어 있어 교정을 반영할 수 없습니다.",
      },
    };
  }

  const doc = contentJson as ProseMirrorNode;
  const docContent = doc.content ?? [];
  const paragraphNode = docContent[correction.location.paragraphIndex];
  if (!paragraphNode) {
    return {
      error: {
        code: "STALE_CORRECTION",
        message: "교정 좌표가 현재 문단 구조와 일치하지 않습니다.",
      },
    };
  }

  const replacementState: ReplacementState = {
    startOffset: correction.location.startOffset,
    endOffset: correction.location.endOffset,
    replacement: correction.appliedSuggestion,
    inserted: false,
    cursor: 0,
  };
  const updatedParagraphNodes = rebuildNodeWithReplacement(paragraphNode, replacementState);
  if (!replacementState.inserted || updatedParagraphNodes.length !== 1) {
    return {
      error: {
        code: "STALE_CORRECTION",
        message: "교정 좌표를 문단 구조에 반영하지 못했습니다.",
      },
    };
  }

  const nextContent = [...docContent];
  nextContent[correction.location.paragraphIndex] = updatedParagraphNodes[0]!;

  return {
    updatedContentJson: {
      ...doc,
      content: nextContent,
    },
  };
}

function sortCorrectionsForReverseApply(corrections: ResolvedCorrection[]): ResolvedCorrection[] {
  return [...corrections].sort((left, right) => {
    if (left.location.paragraphIndex !== right.location.paragraphIndex) {
      return right.location.paragraphIndex - left.location.paragraphIndex;
    }
    if (left.location.startOffset !== right.location.startOffset) {
      return right.location.startOffset - left.location.startOffset;
    }
    return right.location.endOffset - left.location.endOffset;
  });
}

async function getProofreadJobOrError(
  jobId: string,
  context: ProofreadServiceContext,
): Promise<{ job: ProofreadJobResult } | { error: ApiError }> {
  const jobResult = await getProofreadJobForUser({ jobId }, context);
  if (!jobResult.success) {
    return { error: jobResult.error };
  }

  if (jobResult.data.job.status !== "completed" || jobResult.data.job.result === null) {
    return {
      error: {
        code: "VALIDATION_ERROR",
        message: "완료된 교정 결과가 없어 적용할 수 없습니다.",
      },
    };
  }

  return { job: jobResult.data.job };
}

function validateJobTargetOrError(
  job: ProofreadJobResult,
  target: { workId: string; episodeId: string },
): { ok: true } | { error: ApiError } {
  if (job.workId !== target.workId || job.episodeId !== target.episodeId) {
    return {
      error: {
        code: "VALIDATION_ERROR",
        message: "요청한 교정 작업이 현재 회차와 일치하지 않습니다.",
      },
    };
  }

  return { ok: true };
}

async function applyResolvedCorrections(
  params: {
    workId: string;
    episodeId: string;
    corrections: ResolvedCorrection[];
    proofreadInputHash: string | null;
  },
  context: ProofreadServiceContext,
): Promise<ActionResult<{ version: number; appliedCount: number }>> {
  const repository: ProofreadRepository =
    context.proofreadRepository ?? defaultProofreadRepository;
  try {
    const episode = await repository.getEpisodeForProofread(context.supabaseClient, {
      workId: params.workId,
      episodeId: params.episodeId,
    });
    if (!episode) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      };
    }

    if (episode.contentText === null || episode.contentJson === null) {
      return {
        success: false,
        error: {
          code: "INVALID_EPISODE_CONTENT",
          message: "회차 편집 데이터가 비어 있어 교정을 반영할 수 없습니다.",
        },
      };
    }

    if (
      params.proofreadInputHash !== null &&
      buildProofreadInputHash(episode.contentText) !== params.proofreadInputHash
    ) {
      return {
        success: false,
        error: {
          code: "STALE_CORRECTION",
          message: "교정 대상 텍스트가 이미 변경되었습니다. 새로 교정을 실행해주세요.",
        },
      };
    }

    let updatedText: string = episode.contentText;
    let updatedContentJson: unknown = episode.contentJson;

    for (const correction of sortCorrectionsForReverseApply(params.corrections)) {
      const textResult = applyCorrectionToText(updatedText, correction);
      if ("error" in textResult) {
        return { success: false, error: textResult.error };
      }
      updatedText = textResult.updatedText;

      const jsonResult = applyCorrectionToContentJson(updatedContentJson, correction);
      if ("error" in jsonResult) {
        return { success: false, error: jsonResult.error };
      }
      updatedContentJson = jsonResult.updatedContentJson;
    }

    const counts = computeEditorCharCounts(updatedText);
    const updatedEpisode = await repository.updateEpisodeContentForProofread(
      context.supabaseClient,
      {
        workId: params.workId,
        episodeId: params.episodeId,
        contentJson: updatedContentJson,
        contentText: updatedText,
        charCount: counts.charCount,
        charCountWithSpaces: counts.charCountWithSpaces,
        nextVersion: episode.version + 1,
        expectedCurrentVersion: episode.version,
      },
    );

    if (!updatedEpisode) {
      return {
        success: false,
        error: {
          code: "CONCURRENT_UPDATE",
          message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
        },
      };
    }

    return {
      success: true,
      data: {
        version: updatedEpisode.version,
        appliedCount: params.corrections.length,
      },
    };
  } catch (error: unknown) {
    logger.error(
      "proofread_correction_applier.apply.failed",
      { userId: context.user.id, workId: params.workId, episodeId: params.episodeId },
      error,
    );
    return {
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      },
    };
  }
}

export async function applyCorrectionForUser(
  input: ApplyCorrectionParams,
  context: ProofreadServiceContext,
): Promise<ActionResult<{ version: number; appliedCount: 1 }>> {
  const jobResult = await getProofreadJobOrError(input.jobId, context);
  if ("error" in jobResult) {
    return { success: false, error: jobResult.error };
  }

  const targetValidation = validateJobTargetOrError(jobResult.job, input);
  if ("error" in targetValidation) {
    return { success: false, error: targetValidation.error };
  }

  const resolvedCorrection = getJobCorrectionOrError(
    jobResult.job,
    input.correctionId,
    input.suggestion,
  );
  if ("error" in resolvedCorrection) {
    return { success: false, error: resolvedCorrection.error };
  }

  const applyResult = await applyResolvedCorrections(
      {
        workId: input.workId,
        episodeId: input.episodeId,
        corrections: [resolvedCorrection.correction],
        proofreadInputHash: jobResult.job.inputHash,
      },
      context,
    );

  if (!applyResult.success) {
    return applyResult;
  }

  return {
    success: true,
    data: {
      version: applyResult.data.version,
      appliedCount: 1,
    },
  };
}

export async function applyAllCorrectionsForUser(
  input: ApplyAllCorrectionsParams,
  context: ProofreadServiceContext,
): Promise<ActionResult<{ version: number; appliedCount: number }>> {
  const jobResult = await getProofreadJobOrError(input.jobId, context);
  if ("error" in jobResult) {
    return { success: false, error: jobResult.error };
  }

  const targetValidation = validateJobTargetOrError(jobResult.job, input);
  if ("error" in targetValidation) {
    return { success: false, error: targetValidation.error };
  }

  const corrections = jobResult.job.result?.corrections ?? [];
  if (corrections.length === 0) {
    return {
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "적용할 교정 항목이 없습니다.",
      },
    };
  }

  return applyResolvedCorrections(
    {
      workId: input.workId,
      episodeId: input.episodeId,
      corrections: corrections.map((correction) => ({
        ...correction,
        appliedSuggestion: correction.suggestion,
      })),
      proofreadInputHash: jobResult.job.inputHash,
    },
    context,
  );
}

export const __testables__ = {
  applyCorrectionToText,
  applyCorrectionToContentJson,
  sortCorrectionsForReverseApply,
};
