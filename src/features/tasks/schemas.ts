import { z } from "zod";

export const taskStatusSchema = z.enum([
  "inbox",
  "planned",
  "in_progress",
  "completed",
  "cancelled",
]);

export const taskPrioritySchema = z.enum(["low", "medium", "high", "critical"]);

const taskTitleSchema = z
  .string()
  .trim()
  .min(1, "Enter a task title.")
  .max(240, "Task titles must be 240 characters or fewer.");

const taskDescriptionSchema = z
  .string()
  .trim()
  .max(4_000, "Descriptions must be 4,000 characters or fewer.")
  .nullable()
  .optional();

const taskDateSchema = z
  .string()
  .datetime({ offset: true })
  .nullable()
  .optional();

const taskProjectIdSchema = z.string().uuid("Invalid project identifier.");

export const createTaskSchema = z.object({
  title: taskTitleSchema,
  description: taskDescriptionSchema,
  priority: taskPrioritySchema.default("medium"),
  status: taskStatusSchema.default("inbox"),
  projectId: taskProjectIdSchema.optional(),
  dueAt: taskDateSchema,
  estimatedMinutes: z
    .number()
    .int()
    .positive()
    .max(1_440)
    .nullable()
    .optional(),
});

export const updateTaskSchema = z
  .object({
    id: z.string().uuid("Invalid task identifier."),
    title: taskTitleSchema.optional(),
    description: taskDescriptionSchema,
    priority: taskPrioritySchema.optional(),
    status: taskStatusSchema.optional(),
    dueAt: taskDateSchema,
    estimatedMinutes: z
      .number()
      .int()
      .positive()
      .max(1_440)
      .nullable()
      .optional(),
  })
  .refine(
    ({ title, description, priority, status, dueAt, estimatedMinutes }) =>
      [title, description, priority, status, dueAt, estimatedMinutes].some(
        (value) => value !== undefined,
      ),
    "Provide at least one task field to update.",
  );

export const taskIdSchema = z.object({
  id: z.string().uuid("Invalid task identifier."),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
