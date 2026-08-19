"use server";

import { revalidatePath } from "next/cache";

import {
  calendarEventIdSchema,
  calendarRangeSchema,
  createCalendarEventSchema,
  updateCalendarEventSchema,
  type CalendarRangeInput,
  type CreateCalendarEventInput,
  type UpdateCalendarEventInput,
} from "@/features/calendar/schemas";
import type { CalendarData, CalendarEvent } from "@/features/calendar/types";
import { createClient } from "@/lib/supabase/server";
import { CalendarService } from "@/server/services/calendar-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoCalendarData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Calendar ${operation} failed`, error);
  throw new Error(`Unable to ${operation} this event. Please try again.`);
}

async function getCalendarService() {
  return new CalendarService(await createClient());
}

export async function listCalendarDataAction(
  input: CalendarRangeInput,
): Promise<CalendarData> {
  const parsed = calendarRangeSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid calendar range.",
    );
  }

  try {
    return await withDemoReadFallback({
      label: "calendar",
      live: async () => (await getCalendarService()).listCalendarData(parsed.data),
      demo: () => getDemoCalendarData(parsed.data),
      empty: (data) => data.events.length === 0 && data.dueTasks.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createCalendarEventAction(
  input: CreateCalendarEventInput,
): Promise<CalendarEvent> {
  const parsed = createCalendarEventSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid event data.");
  }

  try {
    const event = await (await getCalendarService()).createEvent(parsed.data);
    revalidatePath("/");
    return event;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateCalendarEventAction(
  input: UpdateCalendarEventInput,
): Promise<CalendarEvent> {
  const parsed = updateCalendarEventSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid event data.");
  }

  try {
    const event = await (await getCalendarService()).updateEvent(parsed.data);
    revalidatePath("/");
    return event;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteCalendarEventAction(input: {
  id: string;
}): Promise<void> {
  const parsed = calendarEventIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid event identifier.",
    );
  }

  try {
    await (await getCalendarService()).deleteEvent(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("delete", error);
  }
}
