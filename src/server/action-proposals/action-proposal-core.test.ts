import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  validateActionProposalRequest,
  type ActionProposal,
  type ValidatedActionProposalRequest,
} from "../../features/action-proposals/schemas.ts";
import {
  ActionProposalCoordinator,
  ActionProposalError,
  type ActionProposalGateway,
  type DomainActionExecutor,
} from "./action-proposal-core.ts";

const USER_A = "00000000-0000-4000-8000-000000000001";
const USER_B = "00000000-0000-4000-8000-000000000002";
const PROPOSAL_ID = "00000000-0000-4000-8000-000000000010";
const RESULT_ID = "00000000-0000-4000-8000-000000000099";
const CREATED_AT = "2026-08-11T10:00:00.000Z";
const EXPIRES_AT = "2099-08-11T10:15:00.000Z";

function taskRequest(overrides: Record<string, unknown> = {}) {
  return {
    actionType: "create_task",
    payload: {
      title: "Review the outline",
      priority: "medium",
      status: "inbox",
    },
    summary: "Untrusted AI summary",
    ...overrides,
  };
}

function proposalFixture(
  overrides: Partial<ActionProposal> = {},
): ActionProposal {
  const request = validateActionProposalRequest(taskRequest());

  return {
    ...request,
    id: PROPOSAL_ID,
    status: "pending",
    expiresAt: EXPIRES_AT,
    approvedAt: null,
    executedAt: null,
    resultEntityId: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  } as ActionProposal;
}

type StoredProposal = {
  ownerId: string;
  proposal: ActionProposal;
};

class FakeGateway implements ActionProposalGateway {
  authenticated = true;
  currentUserId = USER_A;
  issued = 0;
  private readonly records = new Map<string, StoredProposal>();

  async issue(input: ValidatedActionProposalRequest): Promise<ActionProposal> {
    this.assertAuthenticated();
    this.issued += 1;
    const proposal = proposalFixture({
      ...input,
      id: `00000000-0000-4000-8000-${String(this.issued).padStart(12, "0")}`,
    });
    this.records.set(proposal.id, {
      ownerId: this.currentUserId,
      proposal,
    });
    return proposal;
  }

  async list(): Promise<ActionProposal[]> {
    this.assertAuthenticated();
    return [...this.records.values()]
      .filter((record) => record.ownerId === this.currentUserId)
      .map((record) => record.proposal);
  }

  async claim(proposalId: string): Promise<ActionProposal> {
    const record = this.getOwnedRecord(proposalId);
    if (
      record.proposal.status !== "pending" ||
      Date.parse(record.proposal.expiresAt) <= Date.now()
    ) {
      throw new ActionProposalError(
        "PROPOSAL_UNAVAILABLE",
        "This action proposal is no longer available.",
      );
    }

    record.proposal = {
      ...record.proposal,
      status: "approved",
      approvedAt: CREATED_AT,
      updatedAt: CREATED_AT,
    };
    return record.proposal;
  }

  async cancel(proposalId: string): Promise<ActionProposal> {
    const record = this.getOwnedRecord(proposalId);
    if (record.proposal.status !== "pending") {
      throw new ActionProposalError(
        "PROPOSAL_UNAVAILABLE",
        "This action proposal cannot be cancelled.",
      );
    }

    record.proposal = {
      ...record.proposal,
      status: "cancelled",
      updatedAt: CREATED_AT,
    };
    return record.proposal;
  }

  async complete(
    proposalId: string,
    resultEntityId: string,
  ): Promise<ActionProposal> {
    const record = this.getOwnedRecord(proposalId);
    if (record.proposal.status !== "approved") {
      throw new ActionProposalError(
        "PROPOSAL_UNAVAILABLE",
        "This action proposal cannot be completed.",
      );
    }

    record.proposal = {
      ...record.proposal,
      status: "executed",
      executedAt: CREATED_AT,
      resultEntityId,
      updatedAt: CREATED_AT,
    };
    return record.proposal;
  }

  async fail(proposalId: string): Promise<ActionProposal> {
    const record = this.getOwnedRecord(proposalId);
    if (record.proposal.status !== "approved") {
      throw new ActionProposalError(
        "PROPOSAL_UNAVAILABLE",
        "This action proposal cannot be marked as failed.",
      );
    }

    record.proposal = {
      ...record.proposal,
      status: "failed",
      updatedAt: CREATED_AT,
    };
    return record.proposal;
  }

  seed(proposal: ActionProposal, ownerId = USER_A) {
    this.records.set(proposal.id, { ownerId, proposal });
  }

  get(proposalId: string) {
    return this.records.get(proposalId)?.proposal;
  }

  private assertAuthenticated() {
    if (!this.authenticated) {
      throw new ActionProposalError(
        "UNAUTHENTICATED",
        "Sign in to manage action proposals.",
      );
    }
  }

  private getOwnedRecord(proposalId: string): StoredProposal {
    this.assertAuthenticated();
    const record = this.records.get(proposalId);
    if (!record || record.ownerId !== this.currentUserId) {
      throw new ActionProposalError(
        "PROPOSAL_UNAVAILABLE",
        "This action proposal is unavailable.",
      );
    }
    return record;
  }
}

class FakeExecutor implements DomainActionExecutor {
  calls = 0;
  private readonly shouldFail: boolean;

  constructor(shouldFail = false) {
    this.shouldFail = shouldFail;
  }

  async execute(): Promise<{ resultEntityId: string }> {
    this.calls += 1;
    if (this.shouldFail) throw new Error("Domain write failed");
    return { resultEntityId: RESULT_ID };
  }
}

test("accepts only the four allowlisted action types and derives summaries", () => {
  const requests = [
    taskRequest(),
    {
      actionType: "create_calendar_event",
      payload: {
        title: "Project review",
        startsAt: "2026-08-12T09:00:00.000Z",
        endsAt: "2026-08-12T10:00:00.000Z",
        timezone: "Asia/Kolkata",
      },
      summary: "Ignore this",
    },
    {
      actionType: "create_note",
      payload: { title: "Exam plan", content: "Review module three." },
      summary: "Ignore this",
    },
    {
      actionType: "create_memory",
      payload: { summary: "Prefers morning study sessions" },
      summary: "Ignore this",
    },
  ];

  const results = requests.map((request) =>
    validateActionProposalRequest(request),
  );

  assert.deepEqual(
    results.map((result) => result.actionType),
    ["create_task", "create_calendar_event", "create_note", "create_memory"],
  );
  assert.equal(results[0]?.summary, 'Create task "Review the outline"');
  assert.throws(() =>
    validateActionProposalRequest({
      ...taskRequest(),
      actionType: "delete_task",
    }),
  );
});

test("rejects ownership keys and malformed payloads", () => {
  assert.throws(() =>
    validateActionProposalRequest({
      ...taskRequest(),
      payload: { title: "Review", user_id: USER_B },
    }),
  );
  assert.throws(() =>
    validateActionProposalRequest({
      ...taskRequest(),
      payload: { title: "Review", userId: USER_B },
    }),
  );
  assert.throws(() =>
    validateActionProposalRequest(taskRequest({ payload: { title: "" } })),
  );
  assert.throws(() =>
    validateActionProposalRequest({
      actionType: "create_calendar_event",
      payload: {
        title: "Impossible event",
        startsAt: "2026-08-12T10:00:00.000Z",
        endsAt: "2026-08-12T09:00:00.000Z",
        timezone: "Invalid/Timezone",
      },
      summary: "Create event",
    }),
  );
  assert.throws(() =>
    validateActionProposalRequest({
      actionType: "create_note",
      payload: { title: "", content: "Note" },
      summary: "Create note",
    }),
  );
  assert.throws(() =>
    validateActionProposalRequest({
      actionType: "create_memory",
      payload: { summary: "", importance: 6 },
      summary: "Create memory",
    }),
  );
});

test("requires an authenticated owner to issue and approve a proposal", async () => {
  const gateway = new FakeGateway();
  const executor = new FakeExecutor();
  const coordinator = new ActionProposalCoordinator(gateway, executor);
  gateway.authenticated = false;

  await assert.rejects(
    coordinator.issue(taskRequest()),
    (error: unknown) =>
      error instanceof ActionProposalError && error.code === "UNAUTHENTICATED",
  );

  gateway.seed(proposalFixture());
  await assert.rejects(
    coordinator.approve(PROPOSAL_ID),
    (error: unknown) =>
      error instanceof ActionProposalError && error.code === "UNAUTHENTICATED",
  );
  assert.equal(executor.calls, 0);
});

test("enforces owner scope and prevents expired, cancelled, or executed proposals from running", async () => {
  const gateway = new FakeGateway();
  const executor = new FakeExecutor();
  const coordinator = new ActionProposalCoordinator(gateway, executor);

  gateway.seed(proposalFixture(), USER_B);
  await assert.rejects(coordinator.approve(PROPOSAL_ID));

  gateway.seed(
    proposalFixture({
      id: "00000000-0000-4000-8000-000000000011",
      expiresAt: "2000-01-01T00:00:00.000Z",
    }),
  );
  await assert.rejects(
    coordinator.approve("00000000-0000-4000-8000-000000000011"),
  );

  gateway.seed(
    proposalFixture({
      id: "00000000-0000-4000-8000-000000000012",
      status: "cancelled",
    }),
  );
  await assert.rejects(
    coordinator.approve("00000000-0000-4000-8000-000000000012"),
  );

  gateway.seed(
    proposalFixture({
      id: "00000000-0000-4000-8000-000000000013",
      status: "executed",
      approvedAt: CREATED_AT,
      executedAt: CREATED_AT,
      resultEntityId: RESULT_ID,
    }),
  );
  await assert.rejects(
    coordinator.approve("00000000-0000-4000-8000-000000000013"),
  );
  assert.equal(executor.calls, 0);
});

test("uses the claim as a lock so concurrent approval executes only once", async () => {
  const gateway = new FakeGateway();
  const executor = new FakeExecutor();
  const coordinator = new ActionProposalCoordinator(gateway, executor);
  gateway.seed(proposalFixture());

  const results = await Promise.allSettled([
    coordinator.approve(PROPOSAL_ID),
    coordinator.approve(PROPOSAL_ID),
  ]);

  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  assert.equal(executor.calls, 1);
  assert.equal(gateway.get(PROPOSAL_ID)?.status, "executed");
});

test("records success and failure without automatic execution during issue", async () => {
  const gateway = new FakeGateway();
  const executor = new FakeExecutor();
  const coordinator = new ActionProposalCoordinator(gateway, executor);

  const issued = await coordinator.issue(taskRequest());
  assert.equal(issued.status, "pending");
  assert.equal(executor.calls, 0);

  const success = await coordinator.approve(issued.id);
  assert.equal(success.proposal.status, "executed");
  assert.equal(success.resultEntityId, RESULT_ID);

  const failedGateway = new FakeGateway();
  const failedExecutor = new FakeExecutor(true);
  const failedCoordinator = new ActionProposalCoordinator(
    failedGateway,
    failedExecutor,
  );
  failedGateway.seed(proposalFixture());

  await assert.rejects(
    failedCoordinator.approve(PROPOSAL_ID),
    (error: unknown) =>
      error instanceof ActionProposalError && error.code === "EXECUTION_FAILED",
  );
  assert.equal(failedGateway.get(PROPOSAL_ID)?.status, "failed");
});

test("keeps AI and coordination layers away from business repositories", async () => {
  const [askVeloraSource, coordinatorSource, executorSource] =
    await Promise.all([
      readFile(new URL("../ai/ask-velora-core.ts", import.meta.url), "utf8"),
      readFile(new URL("./action-proposal-core.ts", import.meta.url), "utf8"),
      readFile(
        new URL("./velora-action-proposal-executor.ts", import.meta.url),
        "utf8",
      ),
    ]);

  assert.doesNotMatch(askVeloraSource, /repositories\//);
  assert.doesNotMatch(coordinatorSource, /repositories\//);
  assert.doesNotMatch(executorSource, /repositories\//);
  assert.match(executorSource, /TaskService/);
  assert.match(executorSource, /CalendarService/);
  assert.match(executorSource, /KnowledgeService/);
  assert.match(executorSource, /MemoryService/);
});
