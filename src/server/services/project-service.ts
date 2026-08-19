import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "@/features/projects/schemas";
import type { ProjectDetail, ProjectSummary } from "@/features/projects/types";
import { ProjectRepository } from "@/server/repositories/project-repository";
import { TaskRepository } from "@/server/repositories/task-repository";
import type { Database } from "@/types/supabase";

export class ProjectService {
  private readonly projects: ProjectRepository;
  private readonly tasks: TaskRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.projects = new ProjectRepository(client);
    this.tasks = new TaskRepository(client);
  }

  async listProjects(): Promise<ProjectSummary[]> {
    const userId = await this.getCurrentUserId();
    const [projects, projectTaskStatuses] = await Promise.all([
      this.projects.listForUser(userId),
      this.tasks.listProjectTaskStatusesForUser(userId),
    ]);
    const taskStats = new Map<
      string,
      { taskCount: number; completedTaskCount: number }
    >();

    for (const task of projectTaskStatuses) {
      if (!task.project_id) {
        continue;
      }

      const current = taskStats.get(task.project_id) ?? {
        taskCount: 0,
        completedTaskCount: 0,
      };

      current.taskCount += 1;
      if (task.status === "completed") {
        current.completedTaskCount += 1;
      }

      taskStats.set(task.project_id, current);
    }

    return projects.map((project) => ({
      ...project,
      ...(taskStats.get(project.id) ?? {
        taskCount: 0,
        completedTaskCount: 0,
      }),
    }));
  }

  async getProjectDetail(id: string): Promise<ProjectDetail> {
    const userId = await this.getCurrentUserId();
    const project = await this.projects.findForUser(userId, id);
    const tasks = await this.tasks.listForProjectForUser(userId, project.id);

    return { project, tasks };
  }

  async createProject(input: CreateProjectInput) {
    return this.projects.createForUser(await this.getCurrentUserId(), input);
  }

  async updateProject(input: UpdateProjectInput) {
    return this.projects.updateForUser(await this.getCurrentUserId(), input);
  }

  async deleteProject(id: string): Promise<void> {
    await this.projects.softDeleteForUser(await this.getCurrentUserId(), id);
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
