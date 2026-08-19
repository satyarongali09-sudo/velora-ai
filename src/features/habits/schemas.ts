import { z } from "zod";

export const habitFrequencySchema = z.enum(["daily", "weekly", "custom"]);

const habitNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a habit name.")
  .max(120, "Habit names must be 120 characters or fewer.");

const habitDescriptionSchema = z
  .string()
  .trim()
  .max(2_000, "Descriptions must be 2,000 characters or fewer.")
  .nullable()
  .optional();

const targetCountSchema = z
  .number()
  .int("Choose a whole-number target.")
  .min(1, "Targets must be at least one.")
  .max(99, "Targets cannot exceed 99.");

const habitFieldsSchema = z.object({
  name: habitNameSchema,
  description: habitDescriptionSchema,
  frequency: habitFrequencySchema.default("daily"),
  targetCount: targetCountSchema.default(1),
});

export const createHabitSchema = habitFieldsSchema;

export const updateHabitSchema = habitFieldsSchema
  .partial()
  .extend({ id: z.string().uuid("Invalid habit identifier.") })
  .refine(
    ({ name, description, frequency, targetCount }) =>
      [name, description, frequency, targetCount].some(
        (value) => value !== undefined,
      ),
    "Provide at least one habit field to update.",
  );

export const habitIdSchema = z.object({
  id: z.string().uuid("Invalid habit identifier."),
});

const dateKeySchema = z.string().date("Use a valid calendar date.");

export const habitDataSchema = z.object({ date: dateKeySchema });

export const habitCheckinSchema = z.object({
  habitId: z.string().uuid("Invalid habit identifier."),
  date: dateKeySchema,
});

export type CreateHabitInput = z.infer<typeof createHabitSchema>;
export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;
export type HabitDataInput = z.infer<typeof habitDataSchema>;
export type HabitCheckinInput = z.infer<typeof habitCheckinSchema>;
