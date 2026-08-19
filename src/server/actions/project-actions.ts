"use server";

import { revalidatePath } from "next/cache";

import {
  createProjectSchema,
  projectIdSchema,
  updateProjectSchema,
  type CreateProjectInput,
  type UpdateProjectInput,
} from "@/features/projects/schemas";
import type {
  Project,
  ProjectDetail,
  ProjectSummary,
} from "@/features/projects/types";
import { createClient } from "@/lib/supabase/server";
import { ProjectService } from "@/server/services/project-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import {
  getDemoProjectDetail,
  getDemoProjects,
} from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Project ${operation} failed`, error);
  throw new Error(`Unable to ${operation} this project. Please try again.`);
}

async function getProjectService() {
  return new ProjectService(await createClient());
}

export async function listProjectsAction(): Promise<ProjectSummary[]> {
  try {
    return await withDemoReadFallback({
      label: "projects",
      live: async () => (await getProjectService()).listProjects(),
      demo: getDemoProjects,
      empty: (projects) => projects.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function getProjectDetailAction(input: {
  id: string;
}): Promise<ProjectDetail> {
  const parsed = projectIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid project identifier.",
    );
  }

  try {
    return await withDemoReadFallback({
      label: "project detail",
      live: async () =>
        (await getProjectService()).getProjectDetail(parsed.data.id),
      demo: () => {
        const detail = getDemoProjectDetail(parsed.data.id);
        if (!detail) throw new Error("That demo project is not available.");
        return detail;
      },
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createProjectAction(
  input: CreateProjectInput,
): Promise<Project> {
  const parsed = createProjectSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid project data.");
  }

  try {
    const project = await (
      await getProjectService()
    ).createProject(parsed.data);
    revalidatePath("/");
    return project;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateProjectAction(
  input: UpdateProjectInput,
): Promise<Project> {
  const parsed = updateProjectSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid project data.");
  }

  try {
    const project = await (
      await getProjectService()
    ).updateProject(parsed.data);
    revalidatePath("/");
    return project;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteProjectAction(input: {
  id: string;
}): Promise<void> {
  const parsed = projectIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid project identifier.",
    );
  }

  try {
    await (await getProjectService()).deleteProject(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("delete", error);
  }
}
