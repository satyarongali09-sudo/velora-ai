import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "@/features/projects/schemas";
import type { Project } from "@/features/projects/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type ProjectUpdate = Database["public"]["Tables"]["projects"]["Update"];

const projectColumns =
  "id, user_id, name, description, status, color, icon, start_date, target_date, completed_at, created_at, updated_at, deleted_at";

function normalizeText(value: string | null | undefined) {
  return value?.trim() || null;
}

export class ProjectRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string): Promise<Project[]> {
    const { data, error } = await this.client
      .from("projects")
      .select(projectColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false });

    return throwIfSupabaseError((data ?? []) as Project[], error);
  }

  async listActiveForContext(
    userId: string,
    limit: number,
  ): Promise<Project[]> {
    const { data, error } = await this.client
      .from("projects")
      .select(projectColumns)
      .eq("user_id", userId)
      .eq("status", "active")
      .is("deleted_at", null)
      .order("target_date", { ascending: true, nullsFirst: false })
      .order("updated_at", { ascending: false })
      .limit(limit);

    return throwIfSupabaseError((data ?? []) as Project[], error);
  }

  async findForUser(userId: string, id: string): Promise<Project> {
    const { data, error } = await this.client
      .from("projects")
      .select(projectColumns)
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .maybeSingle();

    const project = throwIfSupabaseError(data as Project | null, error);

    if (!project) {
      throw new Error("Project not found or no longer available.");
    }

    return project;
  }

  async createForUser(
    userId: string,
    input: CreateProjectInput,
  ): Promise<Project> {
    const { data, error } = await this.client
      .from("projects")
      .insert({
        user_id: userId,
        name: input.name,
        description: normalizeText(input.description),
        status: input.status,
        color: normalizeText(input.color),
        icon: normalizeText(input.icon),
        start_date: input.startDate ?? null,
        target_date: input.targetDate ?? null,
      })
      .select(projectColumns)
      .single();

    return throwIfSupabaseError(data as Project, error);
  }

  async updateForUser(
    userId: string,
    input: UpdateProjectInput,
  ): Promise<Project> {
    const update: ProjectUpdate = {};

    if (input.name !== undefined) update.name = input.name;
    if (input.description !== undefined) {
      update.description = normalizeText(input.description);
    }
    if (input.status !== undefined) {
      update.status = input.status;
      update.completed_at =
        input.status === "completed" ? new Date().toISOString() : null;
    }
    if (input.color !== undefined) update.color = normalizeText(input.color);
    if (input.icon !== undefined) update.icon = normalizeText(input.icon);
    if (input.startDate !== undefined) update.start_date = input.startDate;
    if (input.targetDate !== undefined) update.target_date = input.targetDate;

    const { data, error } = await this.client
      .from("projects")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(projectColumns)
      .maybeSingle();

    const project = throwIfSupabaseError(data as Project | null, error);

    if (!project) {
      throw new Error("Project not found or no longer available.");
    }

    return project;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("projects")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Project not found or no longer available.");
    }
  }
}
