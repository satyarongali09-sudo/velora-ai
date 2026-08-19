import { z } from "zod";

const recordTypeSchema = z
  .string()
  .trim()
  .min(1, "Enter a metric name.")
  .max(64, "Metric names must be 64 characters or fewer.");

const valueSchema = z
  .number()
  .finite("Enter a valid numeric value.")
  .min(-1_000_000, "The value is outside the supported range.")
  .max(1_000_000, "The value is outside the supported range.")
  .nullable()
  .optional();

const unitSchema = z
  .string()
  .trim()
  .max(32, "Units must be 32 characters or fewer.")
  .nullable()
  .optional();

const noteSchema = z
  .string()
  .trim()
  .max(2_000, "Notes must be 2,000 characters or fewer.")
  .nullable()
  .optional();

const sourceSchema = z
  .string()
  .trim()
  .max(120, "Sources must be 120 characters or fewer.")
  .nullable()
  .optional();

const recordedAtSchema = z
  .string()
  .datetime({ offset: true })
  .refine(
    (value) => new Date(value).getTime() <= Date.now(),
    "A health record cannot be dated in the future.",
  );

const healthRecordFieldsSchema = z.object({
  note: noteSchema,
  recordedAt: recordedAtSchema,
  recordType: recordTypeSchema,
  source: sourceSchema,
  unit: unitSchema,
  value: valueSchema,
});

export const createHealthRecordSchema = healthRecordFieldsSchema;

export const updateHealthRecordSchema = healthRecordFieldsSchema
  .partial()
  .extend({ id: z.string().uuid("Invalid health record identifier.") })
  .refine(
    ({ note, recordedAt, recordType, source, unit, value }) =>
      [note, recordedAt, recordType, source, unit, value].some(
        (field) => field !== undefined,
      ),
    "Provide at least one health record field to update.",
  );

export const healthRecordIdSchema = z.object({
  id: z.string().uuid("Invalid health record identifier."),
});

export type CreateHealthRecordInput = z.infer<typeof createHealthRecordSchema>;
export type UpdateHealthRecordInput = z.infer<typeof updateHealthRecordSchema>;
