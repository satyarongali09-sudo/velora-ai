// This is the provider-neutral contract validated again by the coordinator.
export const ASK_VELORA_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["answer", "action_proposal"] },
    answer: { type: "string" },
    actionType: {
      anyOf: [
        {
          type: "string",
          enum: [
            "create_task",
            "create_calendar_event",
            "create_note",
            "create_memory",
          ],
        },
        { type: "null" },
      ],
    },
    payload: {
      anyOf: [
        { type: "null" },
        { $ref: "#/$defs/taskPayload" },
        { $ref: "#/$defs/calendarEventPayload" },
        { $ref: "#/$defs/notePayload" },
        { $ref: "#/$defs/memoryPayload" },
      ],
    },
    summary: { type: ["string", "null"] },
  },
  required: ["type", "answer", "actionType", "payload", "summary"],
  additionalProperties: false,
  $defs: {
    taskPayload: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: ["string", "null"] },
        priority: {
          type: "string",
          enum: ["low", "medium", "high", "critical"],
        },
        status: {
          type: "string",
          enum: ["inbox", "planned", "in_progress", "completed", "cancelled"],
        },
        projectId: { type: ["string", "null"] },
        dueAt: { type: ["string", "null"] },
        estimatedMinutes: { type: ["integer", "null"] },
      },
      required: [
        "title",
        "description",
        "priority",
        "status",
        "projectId",
        "dueAt",
        "estimatedMinutes",
      ],
      additionalProperties: false,
    },
    calendarEventPayload: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: ["string", "null"] },
        location: { type: ["string", "null"] },
        startsAt: { type: "string" },
        endsAt: { type: "string" },
        timezone: { type: "string" },
        isAllDay: { type: "boolean" },
        isBusy: { type: "boolean" },
        status: {
          type: "string",
          enum: ["confirmed", "tentative", "cancelled"],
        },
      },
      required: [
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
      additionalProperties: false,
    },
    notePayload: {
      type: "object",
      properties: {
        title: { type: "string" },
        content: { type: "string" },
        isPinned: { type: "boolean" },
      },
      required: ["title", "content", "isPinned"],
      additionalProperties: false,
    },
    memoryPayload: {
      type: "object",
      properties: {
        summary: { type: "string" },
        details: { type: ["string", "null"] },
        importance: { type: "integer" },
        occurredAt: { type: ["string", "null"] },
        sourceReference: { type: ["string", "null"] },
      },
      required: [
        "summary",
        "details",
        "importance",
        "occurredAt",
        "sourceReference",
      ],
      additionalProperties: false,
    },
  },
} as const;
