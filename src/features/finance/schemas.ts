import { z } from "zod";

export const financeRecordTypeSchema = z.enum([
  "income",
  "expense",
  "transfer",
]);

const amountSchema = z
  .number()
  .finite("Enter a valid amount.")
  .positive("Amounts must be greater than zero.")
  .max(99_999_999_999.99, "Amount is too large.");

const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a three-letter currency code.");

const categorySchema = z
  .string()
  .trim()
  .max(120, "Categories must be 120 characters or fewer.")
  .nullable()
  .optional();

const noteSchema = z
  .string()
  .trim()
  .max(2_000, "Notes must be 2,000 characters or fewer.")
  .nullable()
  .optional();

const occurredAtSchema = z.string().datetime({ offset: true });

const financeRecordFieldsSchema = z.object({
  amount: amountSchema,
  category: categorySchema,
  currency: currencySchema.default("USD"),
  note: noteSchema,
  occurredAt: occurredAtSchema,
  recordType: financeRecordTypeSchema,
});

export const createFinanceRecordSchema = financeRecordFieldsSchema;

export const updateFinanceRecordSchema = financeRecordFieldsSchema
  .partial()
  .extend({ id: z.string().uuid("Invalid transaction identifier.") })
  .refine(
    ({ amount, category, currency, note, occurredAt, recordType }) =>
      [amount, category, currency, note, occurredAt, recordType].some(
        (value) => value !== undefined,
      ),
    "Provide at least one transaction field to update.",
  );

export const financeRecordIdSchema = z.object({
  id: z.string().uuid("Invalid transaction identifier."),
});

export type CreateFinanceRecordInput = z.infer<
  typeof createFinanceRecordSchema
>;
export type UpdateFinanceRecordInput = z.infer<
  typeof updateFinanceRecordSchema
>;
