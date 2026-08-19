"use server";

import { revalidatePath } from "next/cache";

import {
  focusSessionIdSchema,
  startFocusSessionSchema,
  type StartFocusSessionInput,
} from "@/features/focus/schemas";
import type { FocusData, FocusSession } from "@/features/focus/types";
import { createClient } from "@/lib/supabase/server";
import { FocusService } from "@/server/services/focus-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoFocusData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Focus ${operation} failed`, error);
  throw new Error(
    `Unable to ${operation} this focus session. Please try again.`,
  );
}

async function getFocusService() {
  return new FocusService(await createClient());
}

export async function listFocusDataAction(): Promise<FocusData> {
  try {
    return await withDemoReadFallback({
      label: "focus",
      live: async () => (await getFocusService()).listFocusData(),
      demo: getDemoFocusData,
      empty: (data) =>
        !data.activeSession && !data.pausedSession && data.history.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function startFocusSessionAction(
  input: StartFocusSessionInput,
): Promise<FocusSession> {
  const parsed = startFocusSessionSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid focus session.",
    );
  }

  try {
    const session = await (await getFocusService()).startSession(parsed.data);
    revalidatePath("/");
    return session;
  } catch (error) {
    return actionError("start", error);
  }
}

async function runSessionAction(
  operation: "pause" | "resume" | "complete" | "cancel",
  input: { id: string },
  perform: (service: FocusService, id: string) => Promise<FocusSession>,
): Promise<FocusSession> {
  const parsed = focusSessionIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid focus session identifier.",
    );
  }

  try {
    const session = await perform(await getFocusService(), parsed.data.id);
    revalidatePath("/");
    return session;
  } catch (error) {
    return actionError(operation, error);
  }
}

export async function pauseFocusSessionAction(input: { id: string }) {
  return await runSessionAction("pause", input, (service, id) =>
    service.pauseSession(id),
  );
}

export async function resumeFocusSessionAction(input: { id: string }) {
  return await runSessionAction("resume", input, (service, id) =>
    service.resumeSession(id),
  );
}

export async function completeFocusSessionAction(input: { id: string }) {
  return await runSessionAction("complete", input, (service, id) =>
    service.completeSession(id),
  );
}

export async function abandonFocusSessionAction(input: { id: string }) {
  return await runSessionAction("cancel", input, (service, id) =>
    service.abandonSession(id),
  );
}
