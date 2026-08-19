export type DashboardUpdate = {
  label: string;
  detail: string;
};

export type DashboardQuickAction = {
  label: string;
  intent: "focus" | "ask" | "capture" | "calendar";
};

export type DashboardModule = {
  title: string;
  summary: string;
  status: string;
  accent: "dark" | "light";
  icon:
    | "health"
    | "calendar"
    | "finance"
    | "knowledge"
    | "projects"
    | "memory"
    | "habits";
};

export type DashboardHomeOverview = {
  greeting: string;
  priority: {
    label: string;
    title: string;
    recovery: string;
    energy: string;
    duration: string;
    completion: number;
  };
  explanation: string;
  updates: DashboardUpdate[];
  quickActions: DashboardQuickAction[];
  modules: DashboardModule[];
};
