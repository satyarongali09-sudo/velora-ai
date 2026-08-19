import { z } from "zod";

export const gmailSyncSchema = z.object({
  pageSize: z.number().int().min(1).max(25).optional(),
  pageToken: z.string().trim().min(1).max(2_048).optional(),
  query: z.string().trim().min(1).max(500).optional(),
});

export type GmailSyncInput = z.infer<typeof gmailSyncSchema>;

export const emailListSchema = z
  .object({
    filter: z
      .enum(["all", "important", "unread", "needs_reply", "recent"])
      .default("all"),
    page: z.number().int().min(0).max(10_000).default(0),
    pageSize: z.number().int().min(10).max(50).default(25),
    query: z.string().trim().max(240).default(""),
  })
  .strict();

export const emailMessageIdSchema = z
  .object({ id: z.string().uuid("Invalid email identifier.") })
  .strict();

export type EmailListInput = z.infer<typeof emailListSchema>;
