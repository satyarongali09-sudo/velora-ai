import type { TodayData } from "@/features/today/types";

export const todayMockData: TodayData = {
  nextAction: {
    title: "Add your first task",
    reason: "Velora needs a real task before it can recommend a next action.",
    duration: "Not set",
    impact: "Not set",
    window: "No schedule yet",
  },
  morningBrief: {
    lines: [
      "Your workspace is ready for its first signal.",
      "Create a task or connect a source to shape today.",
      "Velora will keep this brief grounded in your data.",
    ],
    updatedAt: "Not available yet",
  },
  priorities: [],
  schedule: [],
  weather: {
    temperature: "Not connected",
    condition: "Not connected",
    note: "Connect a weather source when you want weather-aware planning.",
  },
  quickActions: [
    { label: "Plan day", icon: "plan" },
    { label: "Add priority", icon: "add" },
    { label: "Start focus", icon: "focus" },
    { label: "Ask Velora", icon: "ask" },
  ],
  momentum: {
    summary: "0 completed",
    note: "Complete a task to create your first momentum signal.",
    progress: 0,
  },
};
