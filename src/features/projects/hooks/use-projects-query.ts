"use client";

import { useQuery } from "@tanstack/react-query";

import type { ProjectSummary } from "@/features/projects/types";
import { listProjectsAction } from "@/server/actions/project-actions";

export function getProjectsQueryKey(userId: string) {
  return ["projects", userId] as const;
}

export function getProjectDetailQueryKey(userId: string, projectId: string) {
  return ["projects", userId, projectId] as const;
}

type UseProjectsQueryOptions = {
  userId: string;
  initialProjects: ProjectSummary[];
  initialError?: string;
};

export function useProjectsQuery({
  userId,
  initialProjects,
  initialError,
}: UseProjectsQueryOptions) {
  return useQuery<ProjectSummary[], Error>({
    queryKey: getProjectsQueryKey(userId),
    queryFn: listProjectsAction,
    initialData: initialError ? undefined : initialProjects,
    enabled: !initialError,
    staleTime: 30_000,
  });
}
