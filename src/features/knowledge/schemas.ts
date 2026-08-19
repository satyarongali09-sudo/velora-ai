import { z } from "zod";

const titleSchema = z
  .string()
  .trim()
  .min(1, "Enter a note title.")
  .max(240, "Note titles must be 240 characters or fewer.");

const contentSchema = z
  .string()
  .max(50_000, "Notes must be 50,000 characters or fewer.")
  .default("");

const noteFieldsSchema = z.object({
  content: contentSchema,
  isPinned: z.boolean().default(false),
  title: titleSchema,
});

export const createKnowledgeNoteSchema = noteFieldsSchema;

export const updateKnowledgeNoteSchema = noteFieldsSchema
  .partial()
  .extend({ id: z.string().uuid("Invalid note identifier.") })
  .refine(
    ({ content, isPinned, title }) =>
      [content, isPinned, title].some((value) => value !== undefined),
    "Provide at least one note field to update.",
  );

export const knowledgeNoteIdSchema = z.object({
  id: z.string().uuid("Invalid note identifier."),
});

export const knowledgeSearchSchema = z.object({
  query: z
    .string()
    .trim()
    .max(120, "Searches must be 120 characters or fewer.")
    .default(""),
});

export type CreateKnowledgeNoteInput = z.infer<
  typeof createKnowledgeNoteSchema
>;
export type UpdateKnowledgeNoteInput = z.infer<
  typeof updateKnowledgeNoteSchema
>;
export type KnowledgeSearchInput = z.infer<typeof knowledgeSearchSchema>;
