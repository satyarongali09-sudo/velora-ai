import type { AppModule } from "@/stores/use-app-store";

export const workspacePathByModule: Record<AppModule, string> = {
  today: "/",
  tasks: "/tasks",
  calendar: "/calendar",
  focus: "/focus",
  habits: "/habits",
  projects: "/projects",
  knowledge: "/notes",
  memory: "/memories",
  ai: "/ask",
  finance: "/finance",
  health: "/health",
  email: "/gmail",
  integrations: "/integrations",
};

export const workspaceModuleByPath = Object.fromEntries(
  Object.entries(workspacePathByModule)
    .filter(([, path]) => path !== "/")
    .map(([module, path]) => [path.slice(1), module as AppModule]),
) as Record<string, AppModule>;
