import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateHabitInput,
  UpdateHabitInput,
} from "@/features/habits/schemas";
import type { Habit, HabitCheckin } from "@/features/habits/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type HabitUpdate = Database["public"]["Tables"]["habits"]["Update"];
type HabitCheckinUpdate =
  Database["public"]["Tables"]["habit_checkins"]["Update"];

const habitColumns =
  "id, user_id, name, description, frequency, target_count, schedule, color, started_on, created_at, updated_at, deleted_at";
const habitCheckinColumns =
  "id, user_id, habit_id, checkin_date, count, note, created_at, updated_at, deleted_at";

function normalizeText(value: string | null | undefined) {
  return value?.trim() || null;
}

export class HabitRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string, limit?: number): Promise<Habit[]> {
    let query = this.client
      .from("habits")
      .select(habitColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (limit !== undefined) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    return throwIfSupabaseError((data ?? []) as Habit[], error);
  }

  async listCheckinsForUserInRange(
    userId: string,
    startsOn: string,
    endsOn: string,
  ): Promise<HabitCheckin[]> {
    const { data, error } = await this.client
      .from("habit_checkins")
      .select(habitCheckinColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .gte("checkin_date", startsOn)
      .lte("checkin_date", endsOn)
      .order("checkin_date", { ascending: false })
      .order("created_at", { ascending: false });

    return throwIfSupabaseError((data ?? []) as HabitCheckin[], error);
  }

  async findForUser(userId: string, id: string): Promise<Habit> {
    const { data, error } = await this.client
      .from("habits")
      .select(habitColumns)
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .maybeSingle();

    const habit = throwIfSupabaseError(data as Habit | null, error);

    if (!habit) {
      throw new Error("Habit not found or no longer available.");
    }

    return habit;
  }

  async createForUser(userId: string, input: CreateHabitInput): Promise<Habit> {
    const { data, error } = await this.client
      .from("habits")
      .insert({
        user_id: userId,
        name: input.name,
        description: normalizeText(input.description),
        frequency: input.frequency,
        target_count: input.targetCount,
      })
      .select(habitColumns)
      .single();

    return throwIfSupabaseError(data as Habit, error);
  }

  async updateForUser(userId: string, input: UpdateHabitInput): Promise<Habit> {
    const update: HabitUpdate = {};

    if (input.name !== undefined) update.name = input.name;
    if (input.description !== undefined) {
      update.description = normalizeText(input.description);
    }
    if (input.frequency !== undefined) update.frequency = input.frequency;
    if (input.targetCount !== undefined) {
      update.target_count = input.targetCount;
    }

    const { data, error } = await this.client
      .from("habits")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(habitColumns)
      .maybeSingle();

    const habit = throwIfSupabaseError(data as Habit | null, error);

    if (!habit) {
      throw new Error("Habit not found or no longer available.");
    }

    return habit;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("habits")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Habit not found or no longer available.");
    }
  }

  async restoreForUser(userId: string, id: string): Promise<Habit> {
    const { data, error } = await this.client
      .from("habits")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("user_id", userId)
      .not("deleted_at", "is", null)
      .select(habitColumns)
      .maybeSingle();

    const habit = throwIfSupabaseError(data as Habit | null, error);

    if (!habit) {
      throw new Error("Habit not found or no longer available.");
    }

    return habit;
  }

  async findCheckinForHabitOnDate(
    userId: string,
    habitId: string,
    checkinDate: string,
  ): Promise<HabitCheckin | null> {
    const { data, error } = await this.client
      .from("habit_checkins")
      .select(habitCheckinColumns)
      .eq("user_id", userId)
      .eq("habit_id", habitId)
      .eq("checkin_date", checkinDate)
      .is("deleted_at", null)
      .maybeSingle();

    return throwIfSupabaseError(data as HabitCheckin | null, error);
  }

  async createCheckinForUser(
    userId: string,
    habitId: string,
    checkinDate: string,
  ): Promise<HabitCheckin> {
    const { data, error } = await this.client
      .from("habit_checkins")
      .insert({
        user_id: userId,
        habit_id: habitId,
        checkin_date: checkinDate,
        count: 1,
      })
      .select(habitCheckinColumns)
      .single();

    return throwIfSupabaseError(data as HabitCheckin, error);
  }

  async updateCheckinCountForUser(
    userId: string,
    id: string,
    count: number,
  ): Promise<HabitCheckin> {
    const update: HabitCheckinUpdate = { count };
    const { data, error } = await this.client
      .from("habit_checkins")
      .update(update)
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(habitCheckinColumns)
      .maybeSingle();

    const checkin = throwIfSupabaseError(data as HabitCheckin | null, error);

    if (!checkin) {
      throw new Error("Habit check-in not found or no longer available.");
    }

    return checkin;
  }

  async softDeleteCheckinForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("habit_checkins")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Habit check-in not found or no longer available.");
    }
  }
}
