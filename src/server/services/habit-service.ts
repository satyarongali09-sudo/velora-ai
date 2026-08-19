import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateHabitInput,
  HabitCheckinInput,
  HabitDataInput,
  UpdateHabitInput,
} from "@/features/habits/schemas";
import type { HabitData, HabitStats } from "@/features/habits/types";
import { HabitRepository } from "@/server/repositories/habit-repository";
import type { Database } from "@/types/supabase";

function dateFromKey(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function dateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

function weekStartFor(date: string) {
  const start = dateFromKey(date);
  const mondayOffset = (start.getUTCDay() + 6) % 7;
  start.setUTCDate(start.getUTCDate() - mondayOffset);
  return dateKey(start);
}

function getStats(
  data: Pick<HabitData, "habits" | "checkins" | "today">,
): HabitStats {
  const todayCounts = new Map(
    data.checkins
      .filter((checkin) => checkin.checkin_date === data.today)
      .map((checkin) => [checkin.habit_id, checkin.count]),
  );

  return {
    habitCount: data.habits.length,
    completedToday: data.habits.filter(
      (habit) => (todayCounts.get(habit.id) ?? 0) >= habit.target_count,
    ).length,
    checkinsThisWeek: data.checkins.reduce(
      (total, checkin) => total + checkin.count,
      0,
    ),
  };
}

export class HabitService {
  private readonly repository: HabitRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new HabitRepository(client);
  }

  async listHabitData(input: HabitDataInput): Promise<HabitData> {
    const userId = await this.getCurrentUserId();
    const [habits, allCheckins] = await Promise.all([
      this.repository.listForUser(userId),
      this.repository.listCheckinsForUserInRange(
        userId,
        weekStartFor(input.date),
        input.date,
      ),
    ]);
    const activeHabitIds = new Set(habits.map((habit) => habit.id));
    const checkins = allCheckins.filter((checkin) =>
      activeHabitIds.has(checkin.habit_id),
    );
    const data = { habits, checkins, today: input.date };

    return { ...data, stats: getStats(data) };
  }

  async createHabit(input: CreateHabitInput) {
    return this.repository.createForUser(await this.getCurrentUserId(), input);
  }

  async updateHabit(input: UpdateHabitInput) {
    return this.repository.updateForUser(await this.getCurrentUserId(), input);
  }

  async deleteHabit(id: string): Promise<void> {
    await this.repository.softDeleteForUser(await this.getCurrentUserId(), id);
  }

  async restoreHabit(id: string) {
    return this.repository.restoreForUser(await this.getCurrentUserId(), id);
  }

  async checkInHabit(input: HabitCheckinInput) {
    const userId = await this.getCurrentUserId();
    const habit = await this.repository.findForUser(userId, input.habitId);
    const current = await this.repository.findCheckinForHabitOnDate(
      userId,
      habit.id,
      input.date,
    );

    if (current && current.count >= habit.target_count) {
      throw new Error("This habit is already complete for today.");
    }

    if (current) {
      return this.repository.updateCheckinCountForUser(
        userId,
        current.id,
        current.count + 1,
      );
    }

    return this.repository.createCheckinForUser(userId, habit.id, input.date);
  }

  async undoHabitCheckin(input: HabitCheckinInput) {
    const userId = await this.getCurrentUserId();
    await this.repository.findForUser(userId, input.habitId);
    const current = await this.repository.findCheckinForHabitOnDate(
      userId,
      input.habitId,
      input.date,
    );

    if (!current) {
      throw new Error("There is no habit check-in to undo.");
    }

    if (current.count === 1) {
      await this.repository.softDeleteCheckinForUser(userId, current.id);
      return null;
    }

    return this.repository.updateCheckinCountForUser(
      userId,
      current.id,
      current.count - 1,
    );
  }

  private async getCurrentUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getClaims();
    const userId = data?.claims?.sub;

    if (error || typeof userId !== "string") {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return userId;
  }
}
