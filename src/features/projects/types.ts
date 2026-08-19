import type { Task } from "@/features/tasks/types";
import type { Database } from "@/types/supabase";

export type Project = Database["public"]["Tables"]["projects"]["Row"];
export type ProjectStatus = Project["status"];

export type ProjectSummary = Project & {
  taskCount: number;
  completedTaskCount: number;
};

export type ProjectDetail = {
  project: Project;
  tasks: Task[];
};
