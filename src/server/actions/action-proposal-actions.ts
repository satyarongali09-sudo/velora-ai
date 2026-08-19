"use server";

import { revalidatePath } from "next/cache";

import {
  actionProposalIdSchema,
  type ActionProposal,
} from "@/features/action-proposals/schemas";
import { createClient } from "@/lib/supabase/server";
import { ActionProposalError } from "@/server/action-proposals/action-proposal-core";
import { ActionProposalService } from "@/server/services/action-proposal-service";

function actionError(error: unknown): never {
  if (error instanceof ActionProposalError) {
    console.error("Action proposal request rejected", { code: error.code });
    throw new Error(error.message);
  }

  console.error("Action proposal request failed", {
    kind: error instanceof Error ? error.name : "unknown",
  });
  throw new Error(
    "Velora could not process that action proposal. Please try again.",
  );
}

async function getActionProposalService() {
  return new ActionProposalService(await createClient());
}

export async function issueActionProposalAction(
  input: unknown,
): Promise<ActionProposal> {
  try {
    return await (await getActionProposalService()).issue(input);
  } catch (error) {
    return actionError(error);
  }
}

export async function listActionProposalsAction(): Promise<ActionProposal[]> {
  try {
    return await (await getActionProposalService()).list();
  } catch (error) {
    return actionError(error);
  }
}

export async function approveActionProposalAction(input: {
  id: string;
}): Promise<ActionProposal> {
  const parsed = actionProposalIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid action proposal.",
    );
  }

  try {
    const result = await (
      await getActionProposalService()
    ).approve(parsed.data.id);
    revalidatePath("/");
    return result.proposal;
  } catch (error) {
    return actionError(error);
  }
}

export async function cancelActionProposalAction(input: {
  id: string;
}): Promise<ActionProposal> {
  const parsed = actionProposalIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid action proposal.",
    );
  }

  try {
    return await (await getActionProposalService()).cancel(parsed.data.id);
  } catch (error) {
    return actionError(error);
  }
}
