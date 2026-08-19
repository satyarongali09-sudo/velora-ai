import type { AppModule } from "@/stores/use-app-store";

export type ModuleOverview = {
  module: AppModule;
  eyebrow: string;
  title: string;
  description: string;
  stats: Array<{ label: string; value: string }>;
  actions: string[];
};

const emptyStats = [
  { label: "Data", value: "None yet" },
  { label: "Status", value: "Not connected" },
  { label: "Next", value: "Add first item" },
];

const moduleOverviews: Record<AppModule, ModuleOverview> = {
  today: {
    module: "today",
    eyebrow: "Today",
    title: "Your calm daily operating center",
    description:
      "A clear surface for priorities, quick actions, and the next useful step.",
    stats: emptyStats,
    actions: ["Start Focus", "Ask Velora", "Capture Note"],
  },
  tasks: {
    module: "tasks",
    eyebrow: "Tasks",
    title: "A clear view of what comes next",
    description:
      "Plan today, keep upcoming work visible, and review what is done.",
    stats: emptyStats,
    actions: ["New Task", "Plan Today", "Review Completed"],
  },
  ai: {
    module: "ai",
    eyebrow: "AI Workspace",
    title: "Conversation, research, and automation",
    description:
      "Your AI workspace will become more useful as you connect real context.",
    stats: emptyStats,
    actions: ["New Conversation", "Open Canvas", "Prompt Library"],
  },
  email: {
    module: "email",
    eyebrow: "Gmail",
    title: "Your synced inbox",
    description:
      "Browse stored Gmail messages and use only relevant context when you ask Velora.",
    stats: emptyStats,
    actions: ["Open inbox", "Sync Gmail", "Manage connection"],
  },
  integrations: {
    module: "integrations",
    eyebrow: "Integrations",
    title: "Connections you control",
    description:
      "Review connected services and manually track subscriptions you choose to add.",
    stats: emptyStats,
    actions: ["Review connections", "Add subscription", "Manage access"],
  },
  calendar: {
    module: "calendar",
    eyebrow: "Calendar",
    title: "A schedule shaped around your day",
    description:
      "Connect a calendar to bring events, planning, and focus time into Velora.",
    stats: emptyStats,
    actions: ["Plan Week", "Add Event", "Protect Focus"],
  },
  focus: {
    module: "focus",
    eyebrow: "Focus",
    title: "A distraction-free deep work studio",
    description:
      "Add a task to begin a focused session with a clear starting point.",
    stats: emptyStats,
    actions: ["Start Timer", "Capture Distraction", "Ambient Mode"],
  },
  knowledge: {
    module: "knowledge",
    eyebrow: "Knowledge",
    title: "A second brain that grows with you",
    description:
      "Create your first note before Velora begins connecting your ideas.",
    stats: emptyStats,
    actions: ["New Note", "Search Graph", "Summarize"],
  },
  projects: {
    module: "projects",
    eyebrow: "Projects",
    title: "Project workspaces for meaningful work",
    description:
      "Create a project when you are ready to organize milestones and work.",
    stats: emptyStats,
    actions: ["Open Kanban", "Plan Sprint", "Create Milestone"],
  },
  finance: {
    module: "finance",
    eyebrow: "Finance",
    title: "Your personal financial operating system",
    description:
      "Connect or add financial records before Velora summarizes your money.",
    stats: emptyStats,
    actions: ["Review Bills", "Budget", "Ask Advisor"],
  },
  habits: {
    module: "habits",
    eyebrow: "Habits",
    title: "Small routines with useful feedback",
    description: "Add a habit when you are ready to begin a steady practice.",
    stats: emptyStats,
    actions: ["Log Habit", "View Heatmap", "Coach Me"],
  },
  health: {
    module: "health",
    eyebrow: "Health",
    title: "A private view of your wellbeing",
    description:
      "Add or connect health records before Velora reflects your recovery.",
    stats: emptyStats,
    actions: ["Open Recovery", "View Sleep", "Ask Coach"],
  },
  memory: {
    module: "memory",
    eyebrow: "Memory",
    title: "A personal memory layer built from your context",
    description:
      "Your memory space will grow from the notes, tasks, and connections you add.",
    stats: emptyStats,
    actions: ["Search Memory", "Recall", "Open Timeline"],
  },
};

export function getModuleOverview(module: AppModule): ModuleOverview {
  return moduleOverviews[module];
}
