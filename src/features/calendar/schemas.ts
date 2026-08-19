import { z } from "zod";

export const calendarEventStatusSchema = z.enum([
  "confirmed",
  "tentative",
  "cancelled",
]);

const eventTitleSchema = z
  .string()
  .trim()
  .min(1, "Enter an event title.")
  .max(240, "Event titles must be 240 characters or fewer.");

const eventTextSchema = z
  .string()
  .trim()
  .max(4_000, "This field must be 4,000 characters or fewer.")
  .nullable()
  .optional();

const eventTimestampSchema = z.string().datetime({ offset: true });

const timezoneSchema = z
  .string()
  .trim()
  .min(1, "Choose a timezone.")
  .max(64, "Timezone names must be 64 characters or fewer.")
  .refine((timezone) => {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, "Choose a valid timezone.");

const calendarEventFieldsSchema = z.object({
  title: eventTitleSchema,
  description: eventTextSchema,
  location: eventTextSchema,
  startsAt: eventTimestampSchema,
  endsAt: eventTimestampSchema,
  timezone: timezoneSchema,
  isAllDay: z.boolean().default(false),
  isBusy: z.boolean().default(true),
  status: calendarEventStatusSchema.default("confirmed"),
});

function hasValidEventRange({
  startsAt,
  endsAt,
}: {
  startsAt?: string;
  endsAt?: string;
}) {
  return !startsAt || !endsAt || new Date(endsAt) >= new Date(startsAt);
}

export const createCalendarEventSchema = calendarEventFieldsSchema.refine(
  hasValidEventRange,
  {
    message: "The event end must be on or after its start.",
    path: ["endsAt"],
  },
);

export const updateCalendarEventSchema = calendarEventFieldsSchema
  .partial()
  .extend({
    id: z.string().uuid("Invalid event identifier."),
  })
  .refine(
    ({
      title,
      description,
      location,
      startsAt,
      endsAt,
      timezone,
      isAllDay,
      isBusy,
      status,
    }) =>
      [
        title,
        description,
        location,
        startsAt,
        endsAt,
        timezone,
        isAllDay,
        isBusy,
        status,
      ].some((value) => value !== undefined),
    "Provide at least one event field to update.",
  )
  .refine(hasValidEventRange, {
    message: "The event end must be on or after its start.",
    path: ["endsAt"],
  });

export const calendarEventIdSchema = z.object({
  id: z.string().uuid("Invalid event identifier."),
});

export const calendarRangeSchema = z
  .object({
    startsAt: eventTimestampSchema,
    endsAt: eventTimestampSchema,
  })
  .refine(hasValidEventRange, {
    message: "The calendar range is invalid.",
    path: ["endsAt"],
  });

export type CreateCalendarEventInput = z.infer<
  typeof createCalendarEventSchema
>;
export type UpdateCalendarEventInput = z.infer<
  typeof updateCalendarEventSchema
>;
export type CalendarRangeInput = z.infer<typeof calendarRangeSchema>;
