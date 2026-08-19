import type { Database } from "@/types/supabase";

export type FocusSession =
  Database["public"]["Tables"]["focus_sessions"]["Row"];
export type FocusSessionStatus = FocusSession["status"];

export type FocusStats = {
  completedSessionsThisWeek: number;
  focusMinutesThisWeek: number;
  focusMinutesToday: number;
};

export type FocusData = {
  activeSession: FocusSession | null;
  pausedSession: FocusSession | null;
  history: FocusSession[];
  stats: FocusStats;
};
