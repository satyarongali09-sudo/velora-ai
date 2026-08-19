"use client";

import { AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect } from "react";

import { workspacePathByModule } from "@/config/workspace-routes";
import { VeloraDashboard } from "@/features/dashboard/components/velora-dashboard";
import type { FinanceDashboardSummary } from "@/features/finance/types";
import type { HealthDashboardSummary } from "@/features/health/types";
import type { KnowledgeDashboardSummary } from "@/features/knowledge/types";
import type { MemoryDashboardSummary } from "@/features/memory/types";
import type { ProjectSummary } from "@/features/projects/types";
import type { Task } from "@/features/tasks/types";
import type {
  WeatherLocation,
  WeatherSnapshot,
} from "@/features/weather/types";
import { ModuleWorkspace } from "@/features/modules/components/module-workspace";
import { useAppStore } from "@/stores/use-app-store";
import type { AppModule } from "@/stores/use-app-store";

function WorkspaceLoading() {
  return (
    <div
      className="space-y-4 pt-6"
      role="status"
      aria-label="Loading workspace"
    >
      <div className="velora-skeleton h-8 w-44 rounded-lg" />
      <div className="velora-skeleton h-40 rounded-lg" />
    </div>
  );
}

const TasksSurface = dynamic(
  () =>
    import("@/features/tasks/components/tasks-surface").then(
      (module) => module.TasksSurface,
    ),
  { loading: WorkspaceLoading },
);
const AskVeloraSurface = dynamic(
  () =>
    import("@/features/ai/components/ask-velora-surface").then(
      (module) => module.AskVeloraSurface,
    ),
  { loading: WorkspaceLoading },
);
const CalendarSurface = dynamic(
  () =>
    import("@/features/calendar/components/calendar-surface").then(
      (module) => module.CalendarSurface,
    ),
  { loading: WorkspaceLoading },
);
const FocusSurface = dynamic(
  () =>
    import("@/features/focus/components/focus-surface").then(
      (module) => module.FocusSurface,
    ),
  { loading: WorkspaceLoading },
);
const FinanceSurface = dynamic(
  () =>
    import("@/features/finance/components/finance-surface").then(
      (module) => module.FinanceSurface,
    ),
  { loading: WorkspaceLoading },
);
const HealthSurface = dynamic(
  () =>
    import("@/features/health/components/health-surface").then(
      (module) => module.HealthSurface,
    ),
  { loading: WorkspaceLoading },
);
const KnowledgeSurface = dynamic(
  () =>
    import("@/features/knowledge/components/knowledge-surface").then(
      (module) => module.KnowledgeSurface,
    ),
  { loading: WorkspaceLoading },
);
const MemorySurface = dynamic(
  () =>
    import("@/features/memory/components/memory-surface").then(
      (module) => module.MemorySurface,
    ),
  { loading: WorkspaceLoading },
);
const HabitsSurface = dynamic(
  () =>
    import("@/features/habits/components/habits-surface").then(
      (module) => module.HabitsSurface,
    ),
  { loading: WorkspaceLoading },
);
const ProjectsSurface = dynamic(
  () =>
    import("@/features/projects/components/projects-surface").then(
      (module) => module.ProjectsSurface,
    ),
  { loading: WorkspaceLoading },
);
const IntegrationsSurface = dynamic(
  () =>
    import("@/features/integrations/components/integrations-surface").then(
      (module) => module.IntegrationsSurface,
    ),
  { loading: WorkspaceLoading },
);
const GmailWorkspace = dynamic(
  () =>
    import("@/features/email/components/gmail-workspace").then(
      (module) => module.GmailWorkspace,
    ),
  { loading: WorkspaceLoading },
);

type AppHomeProps = {
  initialModule?: AppModule;
  initialTasks: Task[];
  initialTasksError?: string;
  initialProjects: ProjectSummary[];
  initialProjectsError?: string;
  initialFinanceError?: string;
  initialFinanceSummary?: FinanceDashboardSummary;
  initialHealthError?: string;
  initialHealthSummary?: HealthDashboardSummary;
  initialKnowledgeError?: string;
  initialKnowledgeSummary?: KnowledgeDashboardSummary;
  initialMemoryError?: string;
  initialMemorySummary?: MemoryDashboardSummary;
  initialWeather: WeatherSnapshot | null;
  initialWeatherError?: string;
  initialWeatherLocation: WeatherLocation | null;
  taskOwnerId: string;
};

export function AppHome({
  initialModule = "today",
  initialTasks,
  initialTasksError,
  initialProjects,
  initialProjectsError,
  initialWeather,
  initialWeatherError,
  initialWeatherLocation,
  taskOwnerId,
}: AppHomeProps) {
  const activeModule = useAppStore((state) => state.activeModule);
  const setActiveModule = useAppStore((state) => state.setActiveModule);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("integration") === "gmail") {
      setActiveModule("integrations");
      return;
    }
    setActiveModule(initialModule);
  }, [initialModule, setActiveModule]);

  useEffect(() => {
    const targetPath = workspacePathByModule[activeModule];
    if (window.location.pathname === targetPath) return;

    window.history.replaceState(
      window.history.state,
      "",
      `${targetPath}${window.location.search}`,
    );
  }, [activeModule]);

  return (
    <AnimatePresence mode="wait">
      {activeModule === "today" ? (
        <VeloraDashboard
          key="today"
          initialTasks={initialTasks}
          initialTasksError={initialTasksError}
          initialWeather={initialWeather}
          initialWeatherError={initialWeatherError}
          initialWeatherLocation={initialWeatherLocation}
          taskOwnerId={taskOwnerId}
        />
      ) : activeModule === "tasks" ? (
        <TasksSurface
          key="tasks"
          initialTasks={initialTasks}
          initialError={initialTasksError}
          userId={taskOwnerId}
        />
      ) : activeModule === "ai" ? (
        <AskVeloraSurface key="ai" />
      ) : activeModule === "projects" ? (
        <ProjectsSurface
          key="projects"
          userId={taskOwnerId}
          initialProjects={initialProjects}
          initialError={initialProjectsError}
        />
      ) : activeModule === "calendar" ? (
        <CalendarSurface key="calendar" userId={taskOwnerId} />
      ) : activeModule === "focus" ? (
        <FocusSurface
          key="focus"
          userId={taskOwnerId}
          initialTasks={initialTasks}
          initialTasksError={initialTasksError}
          initialProjects={initialProjects}
          initialProjectsError={initialProjectsError}
        />
      ) : activeModule === "habits" ? (
        <HabitsSurface key="habits" userId={taskOwnerId} />
      ) : activeModule === "finance" ? (
        <FinanceSurface key="finance" userId={taskOwnerId} />
      ) : activeModule === "health" ? (
        <HealthSurface key="health" userId={taskOwnerId} />
      ) : activeModule === "knowledge" ? (
        <KnowledgeSurface key="knowledge" userId={taskOwnerId} />
      ) : activeModule === "memory" ? (
        <MemorySurface key="memory" userId={taskOwnerId} />
      ) : activeModule === "integrations" ? (
        <IntegrationsSurface
          key="integrations"
          initialWeatherLocation={initialWeatherLocation}
          userId={taskOwnerId}
        />
      ) : activeModule === "email" ? (
        <GmailWorkspace key="email" userId={taskOwnerId} />
      ) : (
        <ModuleWorkspace key={activeModule} module={activeModule} />
      )}
    </AnimatePresence>
  );
}
