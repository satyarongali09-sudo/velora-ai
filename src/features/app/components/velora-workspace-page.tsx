import { AppHome } from "@/features/app/components/app-home";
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
import { createClient } from "@/lib/supabase/server";
import {
  isDemoModeEnabled,
  withDemoReadFallback,
} from "@/server/demo/demo-mode";
import {
  getDemoFinanceData,
  getDemoHealthData,
  getDemoKnowledgeData,
  getDemoMemoryData,
  getDemoProjects,
  getDemoTasks,
  mergeDemoTasks,
} from "@/server/demo/demo-workspace";
import { FinanceService } from "@/server/services/finance-service";
import { HealthService } from "@/server/services/health-service";
import { KnowledgeService } from "@/server/services/knowledge-service";
import { MemoryService } from "@/server/services/memory-service";
import { ProjectService } from "@/server/services/project-service";
import { TaskService } from "@/server/services/task-service";
import { WeatherService } from "@/server/services/weather-service";
import { getStoredWeatherLocation } from "@/server/weather/weather-location-store";
import type { AppModule } from "@/stores/use-app-store";

export async function VeloraWorkspacePage({
  initialModule = "today",
}: {
  initialModule?: AppModule;
} = {}) {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const taskOwnerId = claimsData?.claims?.sub;

  if (typeof taskOwnerId !== "string") {
    throw new Error("Authenticated task ownership could not be determined.");
  }

  let initialTasks: Task[] = [];
  let initialTasksError: string | undefined;
  let initialProjects: ProjectSummary[] = [];
  let initialProjectsError: string | undefined;
  let initialFinanceSummary: FinanceDashboardSummary | undefined;
  let initialFinanceError: string | undefined;
  let initialHealthSummary: HealthDashboardSummary | undefined;
  let initialHealthError: string | undefined;
  let initialKnowledgeSummary: KnowledgeDashboardSummary | undefined;
  let initialKnowledgeError: string | undefined;
  let initialMemorySummary: MemoryDashboardSummary | undefined;
  let initialMemoryError: string | undefined;
  let initialWeather: WeatherSnapshot | null = null;
  let initialWeatherError: string | undefined;
  let initialWeatherLocation: WeatherLocation | null = null;

  try {
    initialTasks = await withDemoReadFallback({
      label: "home tasks",
      live: () => new TaskService(supabase).listTasks(),
      demo: getDemoTasks,
      empty: (tasks) => tasks.length === 0,
    });
    if (isDemoModeEnabled()) initialTasks = mergeDemoTasks(initialTasks);
  } catch (error) {
    console.error("Initial task load failed", {
      kind: error instanceof Error ? error.name : "unknown",
    });
    initialTasksError = "Tasks could not be loaded. Please try again.";
  }

  try {
    initialProjects = await withDemoReadFallback({
      label: "home projects",
      live: () => new ProjectService(supabase).listProjects(),
      demo: getDemoProjects,
      empty: (projects) => projects.length === 0,
    });
  } catch (error) {
    console.error("Initial project load failed", {
      kind: error instanceof Error ? error.name : "unknown",
    });
    initialProjectsError = "Projects could not be loaded. Please try again.";
  }

  try {
    initialFinanceSummary = await withDemoReadFallback({
      label: "home finance",
      live: () => new FinanceService(supabase).getDashboardSummary(),
      demo: () => ({
        transactionCount: getDemoFinanceData().transactions.length,
      }),
      empty: (summary) => summary.transactionCount === 0,
    });
  } catch (error) {
    console.error("Initial finance load failed", {
      kind: error instanceof Error ? error.name : "unknown",
    });
    initialFinanceError = "Finance could not be loaded. Please try again.";
  }

  try {
    initialHealthSummary = await withDemoReadFallback({
      label: "home health",
      live: () => new HealthService(supabase).getDashboardSummary(),
      demo: () => getDemoHealthData().summary,
      empty: (summary) => summary.recordCount === 0,
    });
  } catch (error) {
    console.error("Initial health load failed", {
      kind: error instanceof Error ? error.name : "unknown",
    });
    initialHealthError = "Health could not be loaded. Please try again.";
  }

  try {
    initialKnowledgeSummary = await withDemoReadFallback({
      label: "home notes",
      live: () => new KnowledgeService(supabase).getDashboardSummary(),
      demo: () => getDemoKnowledgeData().summary,
      empty: (summary) => summary.noteCount === 0,
    });
  } catch (error) {
    console.error("Initial knowledge load failed", {
      kind: error instanceof Error ? error.name : "unknown",
    });
    initialKnowledgeError = "Knowledge could not be loaded. Please try again.";
  }

  try {
    initialMemorySummary = await withDemoReadFallback({
      label: "home memories",
      live: () => new MemoryService(supabase).getDashboardSummary(),
      demo: () => getDemoMemoryData().summary,
      empty: (summary) => summary.memoryCount === 0,
    });
  } catch (error) {
    console.error("Initial memory load failed", {
      kind: error instanceof Error ? error.name : "unknown",
    });
    initialMemoryError = "Memory could not be loaded. Please try again.";
  }

  initialWeatherLocation = await getStoredWeatherLocation(taskOwnerId);
  if (initialWeatherLocation) {
    try {
      initialWeather = await new WeatherService().getWeatherSnapshot(
        initialWeatherLocation,
      );
    } catch (error) {
      console.error("Initial weather load failed", {
        kind: error instanceof Error ? error.name : "unknown",
      });
      initialWeatherError = "Weather is unavailable right now.";
    }
  }

  return (
    <AppHome
      initialModule={initialModule}
      initialTasks={initialTasks}
      initialTasksError={initialTasksError}
      initialProjects={initialProjects}
      initialProjectsError={initialProjectsError}
      initialFinanceSummary={initialFinanceSummary}
      initialFinanceError={initialFinanceError}
      initialHealthSummary={initialHealthSummary}
      initialHealthError={initialHealthError}
      initialKnowledgeSummary={initialKnowledgeSummary}
      initialKnowledgeError={initialKnowledgeError}
      initialMemorySummary={initialMemorySummary}
      initialMemoryError={initialMemoryError}
      initialWeather={initialWeather}
      initialWeatherError={initialWeatherError}
      initialWeatherLocation={initialWeatherLocation}
      taskOwnerId={taskOwnerId}
    />
  );
}
