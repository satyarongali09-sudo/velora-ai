import { z } from "zod";

const nullableText = (maximum: number, message: string) =>
  z
    .string()
    .trim()
    .max(maximum, message)
    .nullable()
    .optional()
    .transform((value) => value || null);

const memoryFieldsSchema = z.object({
  details: nullableText(
    10_000,
    "Memory details must be 10,000 characters or fewer.",
  ),
  importance: z
    .number()
    .int("Choose a whole-number importance.")
    .min(1, "Importance must be between 1 and 5.")
    .max(5, "Importance must be between 1 and 5.")
    .default(3),
  occurredAt: z.string().datetime().nullable().optional(),
  sourceReference: nullableText(
    500,
    "A source reference must be 500 characters or fewer.",
  ),
  summary: z
    .string()
    .trim()
    .min(1, "Enter something to remember.")
    .max(1_000, "Memories must be 1,000 characters or fewer."),
});

export const createMemorySchema = memoryFieldsSchema;

export const updateMemorySchema = memoryFieldsSchema
  .partial()
  .extend({ id: z.string().uuid("Invalid memory identifier.") })
  .refine(
    ({ details, importance, occurredAt, sourceReference, summary }) =>
      [details, importance, occurredAt, sourceReference, summary].some(
        (value) => value !== undefined,
      ),
    "Provide at least one memory field to update.",
  );

export const memoryIdSchema = z.object({
  id: z.string().uuid("Invalid memory identifier."),
});

export const memorySearchSchema = z.object({
  query: z
    .string()
    .trim()
    .max(120, "Searches must be 120 characters or fewer.")
    .default(""),
});

export type CreateMemoryInput = z.infer<typeof createMemorySchema>;
export type UpdateMemoryInput = z.infer<typeof updateMemorySchema>;
export type MemorySearchInput = z.infer<typeof memorySearchSchema>;
