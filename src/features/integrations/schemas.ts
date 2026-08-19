import { z } from "zod";

export const integrationConnectionIdSchema = z.object({
  id: z.string().uuid("Invalid integration connection."),
});
