import type { SupabaseClient } from "@supabase/supabase-js";

import {
  parseStoredActionProposal,
  type ActionProposal,
  type ValidatedActionProposalRequest,
} from "@/features/action-proposals/schemas";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import {
  ActionProposalError,
  type ActionProposalGateway,
} from "@/server/action-proposals/action-proposal-core";
import type { Database, Json } from "@/types/supabase";

function actionProposalFailure(message: string): never {
  throw new ActionProposalError("PROPOSAL_UNAVAILABLE", message);
}

export class SupabaseActionProposalGateway implements ActionProposalGateway {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async issue(input: ValidatedActionProposalRequest): Promise<ActionProposal> {
    const userId = await this.getCurrentUserId();

    try {
      const { data, error } = await this.client.rpc("issue_action_proposal", {
        p_action_type: input.actionType,
        p_payload: input.payload as Json,
        p_summary: input.summary,
      });

      return this.parseOwnedProposal(throwIfSupabaseError(data, error), userId);
    } catch (error) {
      if (error instanceof ActionProposalError) throw error;
      return actionProposalFailure(
        "Velora could not save that action proposal.",
      );
    }
  }

  async list(): Promise<ActionProposal[]> {
    const userId = await this.getCurrentUserId();

    try {
      const { data, error } = await this.client
        .from("action_proposals")
        .select(
          "id, user_id, action_type, payload, summary, status, expires_at, approved_at, executed_at, result_entity_id, created_at, updated_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(12);

      return throwIfSupabaseError(data ?? [], error).map((proposal) =>
        this.parseOwnedProposal(proposal, userId),
      );
    } catch (error) {
      if (error instanceof ActionProposalError) throw error;
      return actionProposalFailure(
        "Velora could not load your action proposals.",
      );
    }
  }

  async claim(proposalId: string): Promise<ActionProposal> {
    return this.transition(
      "claim_action_proposal",
      { p_proposal_id: proposalId },
      "This action proposal is no longer available.",
    );
  }

  async cancel(proposalId: string): Promise<ActionProposal> {
    return this.transition(
      "cancel_action_proposal",
      { p_proposal_id: proposalId },
      "This action proposal cannot be cancelled.",
    );
  }

  async complete(
    proposalId: string,
    resultEntityId: string,
  ): Promise<ActionProposal> {
    return this.transition(
      "complete_action_proposal",
      {
        p_proposal_id: proposalId,
        p_result_entity_id: resultEntityId,
      },
      "Velora could not record the completed action.",
    );
  }

  async fail(proposalId: string): Promise<ActionProposal> {
    return this.transition(
      "fail_action_proposal",
      { p_proposal_id: proposalId },
      "Velora could not record the action failure.",
    );
  }

  private async transition(
    functionName:
      | "cancel_action_proposal"
      | "claim_action_proposal"
      | "complete_action_proposal"
      | "fail_action_proposal",
    args:
      | { p_proposal_id: string }
      | { p_proposal_id: string; p_result_entity_id: string },
    message: string,
  ): Promise<ActionProposal> {
    const userId = await this.getCurrentUserId();

    try {
      const { data, error } = await this.client.rpc(functionName, args);
      return this.parseOwnedProposal(throwIfSupabaseError(data, error), userId);
    } catch (error) {
      if (error instanceof ActionProposalError) throw error;
      return actionProposalFailure(message);
    }
  }

  private async getCurrentUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getClaims();
    const userId = data?.claims?.sub;

    if (error || typeof userId !== "string") {
      throw new ActionProposalError(
        "UNAUTHENTICATED",
        "Sign in to manage action proposals.",
      );
    }

    return userId;
  }

  private parseOwnedProposal(
    input: unknown,
    expectedUserId: string,
  ): ActionProposal {
    const { proposal, userId } = parseStoredActionProposal(input);

    if (userId !== expectedUserId) {
      return actionProposalFailure("This action proposal is unavailable.");
    }

    return proposal;
  }
}
