import type { AppModule } from "@/stores/use-app-store";
import type { GlobalSearchSource } from "@/services/global-search-contract";

export type SearchItem = {
  id: string;
  type: GlobalSearchSource | "workspace";
  title: string;
  description: string;
  module: AppModule;
};

export const workspaceSearchItems: SearchItem[] = [
  {
    id: "today",
    type: "workspace",
    title: "Home",
    description: "What matters today.",
    module: "today",
  },
  {
    id: "tasks",
    type: "workspace",
    title: "Tasks",
    description: "Today, upcoming, and completed work.",
    module: "tasks",
  },
  {
    id: "ai",
    type: "workspace",
    title: "Ask Velora",
    description: "Grounded answers and reviewable actions.",
    module: "ai",
  },
  {
    id: "integrations",
    type: "workspace",
    title: "Integrations",
    description: "Review connected services and track subscriptions.",
    module: "integrations",
  },
  {
    id: "email",
    type: "workspace",
    title: "Gmail",
    description: "Browse and search synced email.",
    module: "email",
  },
  {
    id: "calendar",
    type: "workspace",
    title: "Calendar",
    description: "Plan and manage your schedule.",
    module: "calendar",
  },
  {
    id: "focus",
    type: "workspace",
    title: "Focus",
    description: "Start and manage focus sessions.",
    module: "focus",
  },
  {
    id: "knowledge",
    type: "workspace",
    title: "Notes",
    description: "Create and search your notes.",
    module: "knowledge",
  },
  {
    id: "projects",
    type: "workspace",
    title: "Projects",
    description: "Organize project work and tasks.",
    module: "projects",
  },
  {
    id: "finance",
    type: "workspace",
    title: "Finance",
    description: "Review your private financial records.",
    module: "finance",
  },
  {
    id: "habits",
    type: "workspace",
    title: "Habits",
    description: "Track routines and check-ins.",
    module: "habits",
  },
  {
    id: "health",
    type: "workspace",
    title: "Health",
    description: "Review your health records.",
    module: "health",
  },
  {
    id: "memory",
    type: "workspace",
    title: "Memories",
    description: "Recall saved personal context.",
    module: "memory",
  },
];

export function searchVelora(query: string): SearchItem[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  if (!normalizedQuery) return workspaceSearchItems;

  return workspaceSearchItems.filter((workspace) =>
    `${workspace.title} ${workspace.description}`
      .toLocaleLowerCase()
      .includes(normalizedQuery),
  );
}
