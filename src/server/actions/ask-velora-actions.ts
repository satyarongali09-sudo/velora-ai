"use server";

import {
  askVeloraRequestSchema,
  type AskVeloraRequestInput,
} from "@/features/ai/schemas";
import {
  AskVeloraError,
  type AskVeloraResponse,
} from "@/server/ai/ask-velora-core";
import { createClient } from "@/lib/supabase/server";
import { AskVeloraService } from "@/server/services/ask-velora-service";
import { isDemoModeEnabled } from "@/server/demo/demo-mode";

export type AskVeloraActionErrorCode =
  | "AI_UNAVAILABLE"
  | "AUTH_REQUIRED"
  | "CONTEXT_UNAVAILABLE"
  | "VALIDATION_ERROR";

export type AskVeloraActionResult =
  | { data: AskVeloraResponse; success: true }
  | { code: AskVeloraActionErrorCode; message: string; success: false };

function actionError(
  error: unknown,
): Extract<AskVeloraActionResult, { success: false }> {
  if (error instanceof AskVeloraError) {
    console.error("Ask Velora request rejected", { code: error.code });
    if (error.code === "UNAUTHENTICATED") {
      return {
        code: "AUTH_REQUIRED",
        message: "Sign in to ask Velora about your personal context.",
        success: false,
      };
    }

    if (error.code === "CONTEXT_FAILURE") {
      return {
        code: "CONTEXT_UNAVAILABLE",
        message:
          "Velora couldn't read the relevant data right now. Your data is safe. Try again.",
        success: false,
      };
    }

    if (error.code === "AI_NOT_CONFIGURED") {
      return {
        code: "AI_UNAVAILABLE",
        message:
          "Gemini is not configured on this server yet. Your data is safe.",
        success: false,
      };
    }

    if (error.code === "AI_PROVIDER_TIMEOUT") {
      return {
        code: "AI_UNAVAILABLE",
        message:
          "Gemini took too long to respond. Your data is safe. Try again.",
        success: false,
      };
    }

    return {
      code: "AI_UNAVAILABLE",
      message:
        "Gemini is temporarily unavailable. Your data is safe. Try again.",
      success: false,
    };
  }

  console.error("Ask Velora request failed", {
    kind: error instanceof Error ? error.name : "unknown",
  });
  return {
    code: "AI_UNAVAILABLE",
    message: "Gemini is temporarily unavailable. Your data is safe. Try again.",
    success: false,
  };
}

export async function askVeloraAction(
  input: AskVeloraRequestInput,
): Promise<AskVeloraActionResult> {
  const parsed = askVeloraRequestSchema.safeParse(input);

  if (!parsed.success) {
    return {
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid Ask Velora request.",
      success: false,
    };
  }

  try {
    return {
      data: await new AskVeloraService(await createClient()).ask(parsed.data),
      success: true,
    };
  } catch (error) {
    return actionError(error);
  }
}

export async function getAskVeloraConfigurationAction() {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const demoMode = isDemoModeEnabled();

  return {
    configured: hasGemini || demoMode,
    demoMode,
    mode: hasGemini ? "live" : demoMode ? "local" : "unavailable",
  } as const;
}
