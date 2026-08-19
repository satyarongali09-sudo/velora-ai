"use server";

import type { ContextRequestInput } from "@/features/context/schemas";
import { contextRequestSchema } from "@/features/context/schemas";
import {
  ContextEngineError,
  type ContextResult,
} from "@/server/context/context-engine";
import { ContextService } from "@/server/services/context-service";
import { createClient } from "@/lib/supabase/server";

function actionError(error: unknown): never {
  if (error instanceof ContextEngineError) {
    console.error("Context assembly rejected", { code: error.code });
    throw new Error(error.message);
  }

  console.error("Context assembly failed", {
    kind: error instanceof Error ? error.name : "unknown",
  });
  throw new Error("Context could not be prepared. Please try again.");
}

export async function buildContextAction(
  input: ContextRequestInput,
): Promise<ContextResult> {
  const parsed = contextRequestSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid context request.",
    );
  }

  try {
    return await new ContextService(await createClient()).buildContext(
      parsed.data,
    );
  } catch (error) {
    return actionError(error);
  }
}
