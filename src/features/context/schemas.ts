import { z } from "zod";

import {
  CONTEXT_SCOPE_VALUES,
  CONTEXT_SOURCE_VALUES,
} from "@/server/context/context-engine";

export const contextRequestSchema = z
  .object({
    projectId: z.string().uuid("Invalid project identifier.").optional(),
    query: z
      .string()
      .trim()
      .max(240, "Context queries must be 240 characters or fewer.")
      .optional(),
    scope: z.enum(CONTEXT_SCOPE_VALUES),
    sources: z.array(z.enum(CONTEXT_SOURCE_VALUES)).max(10).optional(),
    taskId: z.string().uuid("Invalid task identifier.").optional(),
    targetDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid target date.")
      .optional(),
  })
  .strict();

export type ContextRequestInput = z.infer<typeof contextRequestSchema>;
