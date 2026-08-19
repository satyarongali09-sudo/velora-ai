import { z } from "zod";

export const subscriptionBillingFrequencySchema = z.enum([
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
  "custom",
]);

export const subscriptionStatusSchema = z.enum([
  "active",
  "paused",
  "cancelled",
]);

const moneySchema = z
  .number()
  .finite("Enter a valid price.")
  .positive("Price must be greater than zero.")
  .max(99_999_999_999.99, "Price is too large.");

const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a three-letter currency code.");

const optionalText = (maximum: number) =>
  z.string().trim().max(maximum).nullable().optional();

const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
  .nullable()
  .optional();

const subscriptionFieldsSchema = z.object({
  billingFrequency: subscriptionBillingFrequencySchema.default("monthly"),
  category: optionalText(120),
  currency: currencySchema.default("USD"),
  nextBillingDate: optionalDate,
  notes: optionalText(2_000),
  plan: optionalText(160),
  price: moneySchema,
  service: z
    .string()
    .trim()
    .min(1, "Enter a service name.")
    .max(160, "Service names must be 160 characters or fewer."),
  startDate: optionalDate,
  status: subscriptionStatusSchema.default("active"),
});

export const createSubscriptionSchema = subscriptionFieldsSchema;

export const updateSubscriptionSchema = subscriptionFieldsSchema
  .partial()
  .extend({ id: z.string().uuid("Invalid subscription identifier.") })
  .refine(
    ({
      billingFrequency,
      category,
      currency,
      nextBillingDate,
      notes,
      plan,
      price,
      service,
      startDate,
      status,
    }) =>
      [
        billingFrequency,
        category,
        currency,
        nextBillingDate,
        notes,
        plan,
        price,
        service,
        startDate,
        status,
      ].some((value) => value !== undefined),
    "Provide at least one subscription field to update.",
  );

export const subscriptionIdSchema = z.object({
  id: z.string().uuid("Invalid subscription identifier."),
});

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
