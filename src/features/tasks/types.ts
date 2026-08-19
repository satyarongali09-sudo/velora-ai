import type { Database } from "@/types/supabase";

export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type TaskStatus = Task["status"];
export type TaskPriority = Task["priority"];
