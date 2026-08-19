import type { Database } from "@/types/supabase";

export type Habit = Database["public"]["Tables"]["habits"]["Row"];
export type HabitCheckin =
  Database["public"]["Tables"]["habit_checkins"]["Row"];
export type HabitFrequency = Habit["frequency"];

export type HabitStats = {
  completedToday: number;
  habitCount: number;
  checkinsThisWeek: number;
};

export type HabitData = {
  checkins: HabitCheckin[];
  habits: Habit[];
  stats: HabitStats;
  today: string;
};
