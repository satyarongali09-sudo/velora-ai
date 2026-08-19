import {
  actionProposalIdSchema,
  type ActionProposal,
  type ValidatedActionProposalRequest,
  validateActionProposalRequest,
} from "../../features/action-proposals/schemas.ts";

export type ActionProposalErrorCode =
  | "EXECUTION_FAILED"
  | "INVALID_PROPOSAL"
  | "PROPOSAL_UNAVAILABLE"
  | "UNAUTHENTICATED";

export class ActionProposalError extends Error {
  readonly code: ActionProposalErrorCode;

  constructor(code: ActionProposalErrorCode, message: string) {
    super(message);
    this.name = "ActionProposalError";
    this.code = code;
  }
}

export type ActionProposalGateway = {
  cancel(proposalId: string): Promise<ActionProposal>;
  claim(proposalId: string): Promise<ActionProposal>;
  complete(proposalId: string, resultEntityId: string): Promise<ActionProposal>;
  fail(proposalId: string): Promise<ActionProposal>;
  issue(input: ValidatedActionProposalRequest): Promise<ActionProposal>;
  list(): Promise<ActionProposal[]>;
};

export type DomainActionExecutor = {
  execute(proposal: ActionProposal): Promise<{ resultEntityId: string }>;
};

export type ActionProposalExecutionResult = {
  proposal: ActionProposal;
  resultEntityId: string;
};

function parseProposalId(proposalId: string) {
  const parsed = actionProposalIdSchema.safeParse({ id: proposalId });

  if (!parsed.success) {
    throw new ActionProposalError(
      "INVALID_PROPOSAL",
      parsed.error.issues[0]?.message ?? "Invalid action proposal.",
    );
  }

  return parsed.data.id;
}

export class ActionProposalCoordinator {
  private readonly executor: DomainActionExecutor;
  private readonly gateway: ActionProposalGateway;

  constructor(gateway: ActionProposalGateway, executor: DomainActionExecutor) {
    this.gateway = gateway;
    this.executor = executor;
  }

  async issue(input: unknown): Promise<ActionProposal> {
    try {
      return await this.gateway.issue(validateActionProposalRequest(input));
    } catch (error) {
      if (error instanceof ActionProposalError) throw error;

      throw new ActionProposalError(
        "INVALID_PROPOSAL",
        "Velora could not prepare that action proposal.",
      );
    }
  }

  async list(): Promise<ActionProposal[]> {
    return this.gateway.list();
  }

  async cancel(proposalId: string): Promise<ActionProposal> {
    return this.gateway.cancel(parseProposalId(proposalId));
  }

  async approve(proposalId: string): Promise<ActionProposalExecutionResult> {
    const claimed = await this.gateway.claim(parseProposalId(proposalId));

    try {
      const execution = await this.executor.execute(claimed);
      const proposal = await this.gateway.complete(
        claimed.id,
        execution.resultEntityId,
      );

      return { proposal, resultEntityId: execution.resultEntityId };
    } catch {
      try {
        await this.gateway.fail(claimed.id);
      } catch {
        // The claim remains a durable lock even if failure reporting is unavailable.
      }

      throw new ActionProposalError(
        "EXECUTION_FAILED",
        "The approved action could not be completed. Velora will not retry it automatically.",
      );
    }
  }
}
