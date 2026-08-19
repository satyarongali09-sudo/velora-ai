import type { SupabaseClient } from "@supabase/supabase-js";

import type { ActionProposal } from "@/features/action-proposals/schemas";
import {
  ActionProposalCoordinator,
  type ActionProposalExecutionResult,
} from "@/server/action-proposals/action-proposal-core";
import { SupabaseActionProposalGateway } from "@/server/action-proposals/supabase-action-proposal-gateway";
import { VeloraActionProposalExecutor } from "@/server/action-proposals/velora-action-proposal-executor";
import type { Database } from "@/types/supabase";

export class ActionProposalService {
  private readonly coordinator: ActionProposalCoordinator;

  constructor(client: SupabaseClient<Database>) {
    this.coordinator = new ActionProposalCoordinator(
      new SupabaseActionProposalGateway(client),
      new VeloraActionProposalExecutor(client),
    );
  }

  async issue(input: unknown): Promise<ActionProposal> {
    return this.coordinator.issue(input);
  }

  async list(): Promise<ActionProposal[]> {
    return this.coordinator.list();
  }

  async approve(proposalId: string): Promise<ActionProposalExecutionResult> {
    return this.coordinator.approve(proposalId);
  }

  async cancel(proposalId: string): Promise<ActionProposal> {
    return this.coordinator.cancel(proposalId);
  }
}
