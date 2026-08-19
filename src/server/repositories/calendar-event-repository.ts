import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CalendarRangeInput,
  CreateCalendarEventInput,
  UpdateCalendarEventInput,
} from "@/features/calendar/schemas";
import type { CalendarEvent } from "@/features/calendar/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type CalendarEventUpdate =
  Database["public"]["Tables"]["calendar_events"]["Update"];

const calendarEventColumns =
  "id, user_id, calendar_connection_id, external_event_id, title, description, location, starts_at, ends_at, timezone, is_all_day, status, is_busy, recurrence_rule, created_at, updated_at, deleted_at";

function normalizeText(value: string | null | undefined) {
  return value?.trim() || null;
}

function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

export class CalendarEventRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUserInRange(
    userId: string,
    range: CalendarRangeInput,
    limit?: number,
  ): Promise<CalendarEvent[]> {
    let query = this.client
      .from("calendar_events")
      .select(calendarEventColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .lt("starts_at", range.endsAt)
      .gte("ends_at", range.startsAt)
      .order("starts_at", { ascending: true });

    if (limit !== undefined) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    return throwIfSupabaseError((data ?? []) as CalendarEvent[], error);
  }

  async searchForUser(
    userId: string,
    query: string,
    limit: number,
  ): Promise<CalendarEvent[]> {
    const pattern = searchPattern(query);
    const { data, error } = await this.client
      .from("calendar_events")
      .select(calendarEventColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .or(`title.ilike.${pattern},description.ilike.${pattern},location.ilike.${pattern}`)
      .order("starts_at", { ascending: false })
      .limit(limit);

    return throwIfSupabaseError((data ?? []) as CalendarEvent[], error);
  }

  async createForUser(
    userId: string,
    input: CreateCalendarEventInput,
  ): Promise<CalendarEvent> {
    const { data, error } = await this.client
      .from("calendar_events")
      .insert({
        user_id: userId,
        title: input.title,
        description: normalizeText(input.description),
        location: normalizeText(input.location),
        starts_at: input.startsAt,
        ends_at: input.endsAt,
        timezone: input.timezone,
        is_all_day: input.isAllDay,
        is_busy: input.isBusy,
        status: input.status,
      })
      .select(calendarEventColumns)
      .single();

    return throwIfSupabaseError(data as CalendarEvent, error);
  }

  async updateForUser(
    userId: string,
    input: UpdateCalendarEventInput,
  ): Promise<CalendarEvent> {
    const update: CalendarEventUpdate = {};

    if (input.title !== undefined) update.title = input.title;
    if (input.description !== undefined) {
      update.description = normalizeText(input.description);
    }
    if (input.location !== undefined)
      update.location = normalizeText(input.location);
    if (input.startsAt !== undefined) update.starts_at = input.startsAt;
    if (input.endsAt !== undefined) update.ends_at = input.endsAt;
    if (input.timezone !== undefined) update.timezone = input.timezone;
    if (input.isAllDay !== undefined) update.is_all_day = input.isAllDay;
    if (input.isBusy !== undefined) update.is_busy = input.isBusy;
    if (input.status !== undefined) update.status = input.status;

    const { data, error } = await this.client
      .from("calendar_events")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(calendarEventColumns)
      .maybeSingle();

    const event = throwIfSupabaseError(data as CalendarEvent | null, error);

    if (!event) {
      throw new Error("Event not found or no longer available.");
    }

    return event;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("calendar_events")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Event not found or no longer available.");
    }
  }
}
