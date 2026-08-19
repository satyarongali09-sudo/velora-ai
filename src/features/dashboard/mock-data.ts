import type { DashboardHomeOverview } from "@/features/dashboard/types";

// This object contains product defaults only. User-specific values come from
// authenticated Supabase data in the dashboard and task service.
export const dashboardHomeOverview: DashboardHomeOverview = {
  greeting: "Your day is ready",
  priority: {
    label: "Next action",
    title: "Add your first task",
    recovery: "No data yet",
    energy: "No data yet",
    duration: "Not set",
    completion: 0,
  },
  explanation:
    "Velora will surface a next action after you add tasks or connect a source.",
  updates: [
    { label: "No tasks yet", detail: "Create your first task to shape today." },
    {
      label: "No calendar connected",
      detail: "Connect a calendar to see your schedule here.",
    },
    {
      label: "No habits added",
      detail: "Add a habit when you are ready to track it.",
    },
    {
      label: "No notes yet",
      detail: "Create your first note to start building memory.",
    },
  ],
  quickActions: [
    { label: "Start Focus", intent: "focus" },
    { label: "Ask Velora", intent: "ask" },
    { label: "Capture Note", intent: "capture" },
    { label: "Open Calendar", intent: "calendar" },
  ],
  modules: [
    {
      title: "Health",
      summary: "No data yet",
      status: "Empty",
      accent: "dark",
      icon: "health",
    },
    {
      title: "Calendar",
      summary: "Connect a calendar",
      status: "Empty",
      accent: "light",
      icon: "calendar",
    },
    {
      title: "Finance",
      summary: "No records yet",
      status: "Empty",
      accent: "light",
      icon: "finance",
    },
    {
      title: "Knowledge",
      summary: "No notes yet",
      status: "Empty",
      accent: "light",
      icon: "knowledge",
    },
    {
      title: "Projects",
      summary: "No projects yet",
      status: "Empty",
      accent: "light",
      icon: "projects",
    },
    {
      title: "Memory",
      summary: "No memories yet",
      status: "Empty",
      accent: "light",
      icon: "memory",
    },
    {
      title: "Habits",
      summary: "No habits yet",
      status: "Empty",
      accent: "light",
      icon: "habits",
    },
  ],
};
