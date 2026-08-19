import { z } from "zod";

export const projectStatusSchema = z.enum([
  "active",
  "paused",
  "completed",
  "archived",
]);

const projectNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a project name.")
  .max(160, "Project names must be 160 characters or fewer.");

const projectDescriptionSchema = z
  .string()
  .trim()
  .max(4_000, "Descriptions must be 4,000 characters or fewer.")
  .nullable()
  .optional();

const projectTextSchema = z
  .string()
  .trim()
  .max(64, "This value must be 64 characters or fewer.")
  .nullable()
  .optional();

const projectDateSchema = z
  .string()
  .date("Use a valid project date.")
  .nullable()
  .optional();

const projectFieldsSchema = z.object({
  name: projectNameSchema,
  description: projectDescriptionSchema,
  status: projectStatusSchema.default("active"),
  color: projectTextSchema,
  icon: projectTextSchema,
  startDate: projectDateSchema,
  targetDate: projectDateSchema,
});

function hasValidDateRange({
  startDate,
  targetDate,
}: {
  startDate?: string | null;
  targetDate?: string | null;
}) {
  return !startDate || !targetDate || targetDate >= startDate;
}

export const createProjectSchema = projectFieldsSchema.refine(
  hasValidDateRange,
  {
    message: "The target date must be on or after the start date.",
    path: ["targetDate"],
  },
);

export const updateProjectSchema = projectFieldsSchema
  .partial()
  .extend({
    id: z.string().uuid("Invalid project identifier."),
  })
  .refine(
    ({ name, description, status, color, icon, startDate, targetDate }) =>
      [name, description, status, color, icon, startDate, targetDate].some(
        (value) => value !== undefined,
      ),
    "Provide at least one project field to update.",
  )
  .refine(hasValidDateRange, {
    message: "The target date must be on or after the start date.",
    path: ["targetDate"],
  });

export const projectIdSchema = z.object({
  id: z.string().uuid("Invalid project identifier."),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
