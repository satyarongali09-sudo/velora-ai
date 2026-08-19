import type { Task } from "@/features/tasks/types";
import type { Database } from "@/types/supabase";

export type CalendarEvent =
  Database["public"]["Tables"]["calendar_events"]["Row"];
export type CalendarEventStatus = CalendarEvent["status"];

export type CalendarRange = {
  startsAt: string;
  endsAt: string;
};

export type CalendarData = {
  events: CalendarEvent[];
  dueTasks: Task[];
};
