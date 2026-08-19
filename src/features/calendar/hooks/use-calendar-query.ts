"use client";

import { useQuery } from "@tanstack/react-query";

import type { CalendarRange } from "@/features/calendar/types";
import { listCalendarDataAction } from "@/server/actions/calendar-actions";

export function getCalendarQueryKey(userId: string, range: CalendarRange) {
  return ["calendar", userId, range.startsAt, range.endsAt] as const;
}

export function getCalendarBaseQueryKey(userId: string) {
  return ["calendar", userId] as const;
}

export function useCalendarQuery(userId: string, range: CalendarRange | null) {
  return useQuery({
    queryKey: range
      ? getCalendarQueryKey(userId, range)
      : getCalendarBaseQueryKey(userId),
    queryFn: () => {
      if (!range) {
        throw new Error("Calendar range is not ready.");
      }

      return listCalendarDataAction(range);
    },
    enabled: Boolean(range),
    staleTime: 30_000,
  });
}
