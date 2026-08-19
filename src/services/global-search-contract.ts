import { z } from "zod";

export const globalSearchSchema = z
  .object({ query: z.string().trim().min(2).max(120) })
  .strict();

export type GlobalSearchInput = z.infer<typeof globalSearchSchema>;
export type GlobalSearchSource = "calendar" | "email" | "memory" | "note" | "task";

export type GlobalSearchResult = {
  description: string;
  id: string;
  module: "calendar" | "email" | "knowledge" | "memory" | "tasks";
  occurredAt: string | null;
  source: GlobalSearchSource;
  title: string;
};
