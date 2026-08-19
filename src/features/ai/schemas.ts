import { z } from "zod";

export const askVeloraRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Ask Velora a question first.")
    .max(1_000, "Questions must be 1,000 characters or fewer."),
});

export type AskVeloraRequestInput = z.infer<typeof askVeloraRequestSchema>;
