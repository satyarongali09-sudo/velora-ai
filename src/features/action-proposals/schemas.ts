import { z } from "zod";

import {
  createCalendarEventSchema,
  type CreateCalendarEventInput,
} from "../calendar/schemas.ts";
import {
  createKnowledgeNoteSchema,
  type CreateKnowledgeNoteInput,
} from "../knowledge/schemas.ts";
import {
  createMemorySchema,
  type CreateMemoryInput,
} from "../memory/schemas.ts";
import { createTaskSchema, type CreateTaskInput } from "../tasks/schemas.ts";

export const ACTION_PROPOSAL_TYPE_VALUES = [
  "create_task",
  "create_calendar_event",
  "create_note",
  "create_memory",
] as const;

export const ACTION_PROPOSAL_STATUS_VALUES = [
  "pending",
  "approved",
  "executed",
  "cancelled",
  "failed",
] as const;

export const actionProposalTypeSchema = z.enum(ACTION_PROPOSAL_TYPE_VALUES);
export const actionProposalStatusSchema = z.enum(ACTION_PROPOSAL_STATUS_VALUES);
export const actionProposalIdSchema = z.object({
  id: z.string().uuid("Invalid action proposal identifier."),
});

export type ActionProposalType = z.infer<typeof actionProposalTypeSchema>;
export type ActionProposalStatus = z.infer<typeof actionProposalStatusSchema>;

const actionPayloadSchemas = {
  create_task: createTaskSchema,
  create_calendar_event: createCalendarEventSchema,
  create_note: createKnowledgeNoteSchema,
  create_memory: createMemorySchema,
} as const;

const allowedPayloadFields: Record<ActionProposalType, readonly string[]> = {
  create_task: [
    "title",
    "description",
    "priority",
    "status",
    "projectId",
    "dueAt",
    "estimatedMinutes",
  ],
  create_calendar_event: [
    "title",
    "description",
    "location",
    "startsAt",
    "endsAt",
    "timezone",
    "isAllDay",
    "isBusy",
    "status",
  ],
  create_note: ["title", "content", "isPinned"],
  create_memory: [
    "summary",
    "details",
    "importance",
    "occurredAt",
    "sourceReference",
  ],
};

const forbiddenOwnershipKeys = new Set([
  "user_id",
  "userid",
  "owner_id",
  "ownerid",
]);

type ActionProposalPayload =
  | { actionType: "create_task"; payload: CreateTaskInput }
  | {
      actionType: "create_calendar_event";
      payload: CreateCalendarEventInput;
    }
  | { actionType: "create_note"; payload: CreateKnowledgeNoteInput }
  | { actionType: "create_memory"; payload: CreateMemoryInput };

export type ValidatedActionProposalRequest = ActionProposalPayload & {
  summary: string;
};

export type ActionProposal = ValidatedActionProposalRequest & {
  approvedAt: string | null;
  createdAt: string;
  executedAt: string | null;
  expiresAt: string;
  id: string;
  resultEntityId: string | null;
  status: ActionProposalStatus;
  updatedAt: string;
};

const rawActionProposalRequestSchema = z
  .object({
    actionType: actionProposalTypeSchema,
    payload: z.unknown(),
    summary: z
      .string()
      .trim()
      .min(1, "Action proposals need a summary.")
      .max(
        1_000,
        "Action proposal summaries must be 1,000 characters or fewer.",
      ),
  })
  .strict();

const rawModelResponseSchema = z
  .object({
    actionType: actionProposalTypeSchema.nullable(),
    answer: z.string(),
    payload: z.unknown().nullable(),
    summary: z.string().nullable(),
    type: z.enum(["answer", "action_proposal"]),
  })
  .strict();

const storedActionProposalSchema = z.object({
  action_type: actionProposalTypeSchema,
  approved_at: z.string().datetime({ offset: true }).nullable(),
  created_at: z.string().datetime({ offset: true }),
  executed_at: z.string().datetime({ offset: true }).nullable(),
  expires_at: z.string().datetime({ offset: true }),
  id: z.string().uuid(),
  payload: z.unknown(),
  result_entity_id: z.string().uuid().nullable(),
  status: actionProposalStatusSchema,
  summary: z.string().trim().min(1).max(1_000),
  updated_at: z.string().datetime({ offset: true }),
  user_id: z.string().uuid(),
});

export type AskVeloraModelResponse =
  | { type: "answer"; answer: string }
  | {
      type: "action_proposal";
      answer: string;
      proposal: ValidatedActionProposalRequest;
    };

function createProposalSummary(request: ActionProposalPayload): string {
  switch (request.actionType) {
    case "create_task":
      return `Create task \"${request.payload.title}\"`;
    case "create_calendar_event":
      return `Create calendar event \"${request.payload.title}\"`;
    case "create_note":
      return `Create note \"${request.payload.title}\"`;
    case "create_memory":
      return `Save memory \"${request.payload.summary}\"`;
  }
}

function asPayloadRecord(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Action proposal payloads must be objects.");
  }

  return payload as Record<string, unknown>;
}

function ensurePayloadKeys(
  actionType: ActionProposalType,
  payload: Record<string, unknown>,
) {
  for (const key of Object.keys(payload)) {
    if (forbiddenOwnershipKeys.has(key.toLowerCase())) {
      throw new Error(
        "Action proposal payloads cannot include ownership fields.",
      );
    }

    if (!allowedPayloadFields[actionType].includes(key)) {
      throw new Error("Action proposal payload contains an unsupported field.");
    }
  }
}

export function validateActionProposalRequest(
  input: unknown,
): ValidatedActionProposalRequest {
  const request = rawActionProposalRequestSchema.parse(input);
  const payload = asPayloadRecord(request.payload);
  ensurePayloadKeys(request.actionType, payload);

  switch (request.actionType) {
    case "create_task": {
      const validated: ActionProposalPayload = {
        actionType: request.actionType,
        payload: actionPayloadSchemas.create_task.parse(payload),
      };

      return { ...validated, summary: createProposalSummary(validated) };
    }
    case "create_calendar_event": {
      const validated: ActionProposalPayload = {
        actionType: request.actionType,
        payload: actionPayloadSchemas.create_calendar_event.parse(payload),
      };

      return { ...validated, summary: createProposalSummary(validated) };
    }
    case "create_note": {
      const validated: ActionProposalPayload = {
        actionType: request.actionType,
        payload: actionPayloadSchemas.create_note.parse(payload),
      };

      return { ...validated, summary: createProposalSummary(validated) };
    }
    case "create_memory": {
      const validated: ActionProposalPayload = {
        actionType: request.actionType,
        payload: actionPayloadSchemas.create_memory.parse(payload),
      };

      return { ...validated, summary: createProposalSummary(validated) };
    }
  }
}

export function parseAskVeloraModelResponse(
  input: unknown,
): AskVeloraModelResponse {
  const response = rawModelResponseSchema.parse(input);

  if (response.type === "answer") {
    if (
      response.actionType !== null ||
      response.payload !== null ||
      response.summary !== null
    ) {
      throw new Error("Answer responses cannot include an action proposal.");
    }

    return { type: "answer", answer: response.answer };
  }

  if (
    response.actionType === null ||
    response.payload === null ||
    response.summary === null
  ) {
    throw new Error(
      "Action proposals must include an action type, payload, and summary.",
    );
  }

  return {
    type: "action_proposal",
    answer: response.answer,
    proposal: validateActionProposalRequest({
      actionType: response.actionType,
      payload: response.payload,
      summary: response.summary,
    }),
  };
}

export function parseStoredActionProposal(input: unknown): {
  proposal: ActionProposal;
  userId: string;
} {
  const record = storedActionProposalSchema.parse(input);
  const request = validateActionProposalRequest({
    actionType: record.action_type,
    payload: record.payload,
    summary: record.summary,
  });

  return {
    proposal: {
      ...request,
      id: record.id,
      status: record.status,
      expiresAt: record.expires_at,
      approvedAt: record.approved_at,
      executedAt: record.executed_at,
      resultEntityId: record.result_entity_id,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    },
    userId: record.user_id,
  };
}
