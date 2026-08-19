"use client";

import { useQuery } from "@tanstack/react-query";

import type { HabitData } from "@/features/habits/types";
import { listHabitDataAction } from "@/server/actions/habit-actions";

export function getHabitsQueryKey(userId: string, date: string) {
  return ["habits", userId, date] as const;
}

export function useHabitsQuery(userId: string, date: string | null) {
  return useQuery<HabitData, Error>({
    queryKey: ["habits", userId, date ?? "pending"],
    queryFn: () => {
      if (!date) {
        throw new Error("Habit date is not ready.");
      }

      return listHabitDataAction({ date });
    },
    enabled: Boolean(date),
    staleTime: 15_000,
  });
}
