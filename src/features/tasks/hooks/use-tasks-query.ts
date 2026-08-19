"use client";

import { useQuery } from "@tanstack/react-query";

import type { Task } from "@/features/tasks/types";
import { listTasksAction } from "@/server/actions/task-actions";

export function getTasksQueryKey(userId: string) {
  return ["tasks", userId] as const;
}

type UseTasksQueryOptions = {
  userId: string;
  initialTasks: Task[];
  initialError?: string;
};

export function useTasksQuery({
  userId,
  initialTasks,
  initialError,
}: UseTasksQueryOptions) {
  return useQuery<Task[], Error>({
    queryKey: getTasksQueryKey(userId),
    queryFn: listTasksAction,
    initialData: initialError ? undefined : initialTasks,
    enabled: !initialError,
    staleTime: 30_000,
  });
}
