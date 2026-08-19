import { z } from "zod";

const focusSessionId = z.string().uuid("Invalid focus session identifier.");

export const startFocusSessionSchema = z.object({
  taskId: z.string().uuid("Choose a valid task."),
  plannedMinutes: z
    .number()
    .int("Choose a whole number of minutes.")
    .min(1, "Focus sessions must be at least one minute.")
    .max(1_440, "Focus sessions cannot exceed 24 hours."),
  intention: z
    .string()
    .trim()
    .min(1, "Add an intention or leave it empty.")
    .max(240, "Intentions must be 240 characters or fewer.")
    .optional(),
});

export const focusSessionIdSchema = z.object({ id: focusSessionId });

export type StartFocusSessionInput = z.infer<typeof startFocusSessionSchema>;
