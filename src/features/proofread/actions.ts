"use server";

import { ZodType } from "zod";
import {
  AuthError,
  type AuthSessionWithClient,
  requireAuthWithClient,
} from "@/core/auth/auth-session";
import { usersRepository } from "@/core/db/users-repository";
import { logger } from "@/core/utils/logger";
import {
  applyAllCorrectionsInputSchema,
  applyCorrectionInputSchema,
  getProofreadJobInputSchema,
  requestProofreadInputSchema,
} from "@/features/proofread/types";
import { proofreadRepository } from "@/features/proofread/data/proofread-repository";
import {
  applyAllCorrectionsForUser,
  applyCorrectionForUser,
} from "@/features/proofread/services/correction-applier";
import {
  getProofreadJobForUser,
  requestProofreadForEpisode,
} from "@/features/proofread/services/proofread-service";

type ServiceContext = AuthSessionWithClient;

function createValidationErrorResult(message: string): {
  success: false;
  error: { code: "VALIDATION_ERROR"; message: string };
} {
  return {
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
    },
  };
}

function mapActionError(error: unknown): {
  success: false;
  error: { code: string; message: string };
} {
  if (error instanceof AuthError) {
    return {
      success: false,
      error: {
        code: error.code,
        message: error.message,
      },
    };
  }

  logger.error("proofread_actions.unexpected_error", undefined, error);
  return {
    success: false,
    error: {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    },
  };
}

async function parseInputOrValidationError<T>(
  schema: ZodType<T>,
  input: unknown,
): Promise<{ success: true; data: T } | ReturnType<typeof createValidationErrorResult>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return createValidationErrorResult(firstIssue?.message ?? "입력 형식이 올바르지 않습니다.");
  }

  return {
    success: true,
    data: parsed.data,
  };
}

async function createContextOrActionError(): Promise<
  { success: true; data: ServiceContext } | ReturnType<typeof mapActionError>
> {
  try {
    const authSession = await requireAuthWithClient({
      trustProxyHeaders: true,
    });

    return {
      success: true,
      data: authSession,
    };
  } catch (error: unknown) {
    return mapActionError(error);
  }
}

export async function requestProofreadAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof requestProofreadForEpisode>>> {
  const parsedInput = await parseInputOrValidationError(requestProofreadInputSchema, input);
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return requestProofreadForEpisode(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    usersRepository,
    proofreadRepository,
  });
}

export async function getProofreadJobAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof getProofreadJobForUser>>> {
  const parsedInput = await parseInputOrValidationError(getProofreadJobInputSchema, input);
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return getProofreadJobForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    proofreadRepository,
  });
}

export async function applyCorrectionAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof applyCorrectionForUser>>> {
  const parsedInput = await parseInputOrValidationError(applyCorrectionInputSchema, input);
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return applyCorrectionForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    proofreadRepository,
  });
}

export async function applyAllCorrectionsAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof applyAllCorrectionsForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    applyAllCorrectionsInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return applyAllCorrectionsForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    proofreadRepository,
  });
}
