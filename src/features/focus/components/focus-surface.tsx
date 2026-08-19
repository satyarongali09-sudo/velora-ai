"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FolderKanban,
  History,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Target,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import {
  getFocusQueryKey,
  useFocusQuery,
} from "@/features/focus/hooks/use-focus-query";
import type { FocusData, FocusSession } from "@/features/focus/types";
import { useProjectsQuery } from "@/features/projects/hooks/use-projects-query";
import type { ProjectSummary } from "@/features/projects/types";
import { useTasksQuery } from "@/features/tasks/hooks/use-tasks-query";
import type { Task } from "@/features/tasks/types";
import {
  abandonFocusSessionAction,
  completeFocusSessionAction,
  pauseFocusSessionAction,
  resumeFocusSessionAction,
  startFocusSessionAction,
} from "@/server/actions/focus-actions";

const durationOptions = [25, 50, 90];

type FocusSurfaceProps = {
  initialProjects: ProjectSummary[];
  initialProjectsError?: string;
  initialTasks: Task[];
  initialTasksError?: string;
  userId: string;
};

function isFocusable(task: Task) {
  return task.status !== "completed" && task.status !== "cancelled";
}

function formatClock(seconds: number) {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function formatHistoryDate(value: string | null) {
  if (!value) return "Earlier";

  const date = new Date(value);
  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const dayDifference = Math.round((startOfToday - startOfDate) / 86_400_000);

  if (dayDifference === 0) return "Today";
  if (dayDifference === 1) return "Yesterday";

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
  }).format(date);
}

function getElapsedSeconds(session: FocusSession, now: number) {
  const persistedSeconds = session.completed_minutes * 60;

  if (session.status !== "active" || !session.started_at) {
    return persistedSeconds;
  }

  return Math.max(
    persistedSeconds,
    persistedSeconds +
      Math.floor((now - new Date(session.started_at).getTime()) / 1_000),
  );
}

function useSessionClock(session: FocusSession | null) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());

    if (!session || session.status !== "active") {
      return;
    }

    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [session]);

  const elapsedSeconds = session && now ? getElapsedSeconds(session, now) : 0;
  const plannedSeconds = (session?.planned_minutes ?? 0) * 60;

  return {
    elapsedSeconds,
    remainingSeconds: Math.max(0, plannedSeconds - elapsedSeconds),
  };
}

function sessionTask(session: FocusSession | null, tasks: Task[]) {
  return session?.task_id
    ? (tasks.find((task) => task.id === session.task_id) ?? null)
    : null;
}

function projectForTask(task: Task | null, projects: ProjectSummary[]) {
  return task?.project_id
    ? (projects.find((project) => project.id === task.project_id) ?? null)
    : null;
}

function mergeSession(data: FocusData | undefined, session: FocusSession) {
  if (!data) return data;

  const history =
    session.status === "completed" || session.status === "abandoned"
      ? [session, ...data.history.filter((item) => item.id !== session.id)]
      : data.history;

  return {
    ...data,
    activeSession: session.status === "active" ? session : null,
    pausedSession: session.status === "planned" ? session : null,
    history,
  };
}

export function FocusSurface({
  initialProjects,
  initialProjectsError,
  initialTasks,
  initialTasksError,
  userId,
}: FocusSurfaceProps) {
  const queryClient = useQueryClient();
  const focusQueryKey = getFocusQueryKey(userId);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [plannedMinutes, setPlannedMinutes] = useState(25);
  const focusQuery = useFocusQuery(userId);
  const tasksQuery = useTasksQuery({
    userId,
    initialTasks,
    initialError: initialTasksError,
  });
  const projectsQuery = useProjectsQuery({
    userId,
    initialProjects,
    initialError: initialProjectsError,
  });
  const tasks = tasksQuery.data ?? initialTasks;
  const projects = projectsQuery.data ?? initialProjects;
  const focusableTasks = useMemo(() => tasks.filter(isFocusable), [tasks]);
  const data = focusQuery.data;
  const currentSession = data?.activeSession ?? data?.pausedSession ?? null;
  const currentTask = sessionTask(currentSession, tasks);
  const currentProject = projectForTask(currentTask, projects);
  const clock = useSessionClock(currentSession);

  useEffect(() => {
    if (
      !selectedTaskId ||
      !focusableTasks.some((task) => task.id === selectedTaskId)
    ) {
      setSelectedTaskId(focusableTasks[0]?.id ?? "");
    }
  }, [focusableTasks, selectedTaskId]);

  function updateFocusCache(session: FocusSession) {
    queryClient.setQueryData<FocusData>(focusQueryKey, (current) =>
      mergeSession(current, session),
    );
  }

  function refreshFocusData() {
    void queryClient.invalidateQueries({ queryKey: focusQueryKey });
  }

  const startSession = useMutation({
    mutationFn: startFocusSessionAction,
    onMutate: () => setActionError(null),
    onSuccess: (session) => {
      updateFocusCache(session);
      refreshFocusData();
    },
    onError: (error) => setActionError(error.message),
  });
  const pauseSession = useMutation({
    mutationFn: pauseFocusSessionAction,
    onMutate: () => setActionError(null),
    onSuccess: (session) => {
      updateFocusCache(session);
      refreshFocusData();
    },
    onError: (error) => setActionError(error.message),
  });
  const resumeSession = useMutation({
    mutationFn: resumeFocusSessionAction,
    onMutate: () => setActionError(null),
    onSuccess: (session) => {
      updateFocusCache(session);
      refreshFocusData();
    },
    onError: (error) => setActionError(error.message),
  });
  const completeSession = useMutation({
    mutationFn: completeFocusSessionAction,
    onMutate: () => setActionError(null),
    onSuccess: (session) => {
      updateFocusCache(session);
      refreshFocusData();
    },
    onError: (error) => setActionError(error.message),
  });
  const abandonSession = useMutation({
    mutationFn: abandonFocusSessionAction,
    onMutate: () => setActionError(null),
    onSuccess: (session) => {
      updateFocusCache(session);
      refreshFocusData();
    },
    onError: (error) => setActionError(error.message),
  });

  const isMutating =
    startSession.isPending ||
    pauseSession.isPending ||
    resumeSession.isPending ||
    completeSession.isPending ||
    abandonSession.isPending;
  const visibleError =
    actionError ??
    (focusQuery.error as Error | null)?.message ??
    (tasksQuery.error as Error | null)?.message ??
    (projectsQuery.error as Error | null)?.message;

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 18, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <DashboardCard tier="hero" className="p-6 lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Focus
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground lg:text-4xl">
              Give one thing your full attention.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Focus sessions stay private to your account and leave your task
              open until you choose to complete it.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-velora-linen px-4 py-2 text-sm font-semibold text-muted-foreground">
            <Target aria-hidden="true" className="size-4 text-foreground" />
            {data?.stats.focusMinutesToday ?? 0} min today
          </div>
        </div>

        {visibleError ? (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            <span className="flex items-center gap-2 font-medium">
              <AlertTriangle aria-hidden="true" className="size-4" />
              {visibleError}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setActionError(null);
                void Promise.all([
                  focusQuery.refetch(),
                  tasksQuery.refetch(),
                  projectsQuery.refetch(),
                ]);
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {focusQuery.isLoading || tasksQuery.isLoading ? (
          <FocusSkeleton />
        ) : null}

        {!focusQuery.isLoading && !tasksQuery.isLoading ? (
          <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
            <FocusSessionCard
              session={currentSession}
              task={currentTask}
              project={currentProject}
              focusableTasks={focusableTasks}
              selectedTaskId={selectedTaskId}
              plannedMinutes={plannedMinutes}
              remainingSeconds={clock.remainingSeconds}
              elapsedSeconds={clock.elapsedSeconds}
              pending={isMutating}
              onSelectTask={setSelectedTaskId}
              onSelectDuration={setPlannedMinutes}
              onStart={() =>
                startSession.mutate({
                  taskId: selectedTaskId,
                  plannedMinutes,
                })
              }
              onPause={() =>
                currentSession && pauseSession.mutate({ id: currentSession.id })
              }
              onResume={() =>
                currentSession &&
                resumeSession.mutate({ id: currentSession.id })
              }
              onComplete={() =>
                currentSession &&
                completeSession.mutate({ id: currentSession.id })
              }
              onAbandon={() =>
                currentSession &&
                abandonSession.mutate({ id: currentSession.id })
              }
            />

            <FocusStatistics stats={data?.stats} />
          </div>
        ) : null}
      </DashboardCard>

      {!focusQuery.isLoading ? (
        <FocusHistory
          history={data?.history ?? []}
          tasks={tasks}
          projects={projects}
        />
      ) : null}
    </motion.div>
  );
}

function FocusSessionCard({
  elapsedSeconds,
  focusableTasks,
  onAbandon,
  onComplete,
  onPause,
  onResume,
  onSelectDuration,
  onSelectTask,
  onStart,
  pending,
  plannedMinutes,
  project,
  remainingSeconds,
  selectedTaskId,
  session,
  task,
}: {
  elapsedSeconds: number;
  focusableTasks: Task[];
  onAbandon: () => void;
  onComplete: () => void;
  onPause: () => void;
  onResume: () => void;
  onSelectDuration: (minutes: number) => void;
  onSelectTask: (id: string) => void;
  onStart: () => void;
  pending: boolean;
  plannedMinutes: number;
  project: ProjectSummary | null;
  remainingSeconds: number;
  selectedTaskId: string;
  session: FocusSession | null;
  task: Task | null;
}) {
  const paused = session?.status === "planned";
  const timeFinished = session?.status === "active" && remainingSeconds === 0;

  if (!session) {
    if (!focusableTasks.length) {
      return (
        <div className="rounded-[32px] bg-velora-linen p-6 text-center lg:p-8">
          <Target
            aria-hidden="true"
            className="mx-auto size-6 text-muted-foreground"
          />
          <p className="mt-4 text-lg font-extrabold text-foreground">
            No tasks available.
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Create a task first, then return here to start a focused session.
          </p>
        </div>
      );
    }

    return (
      <div className="rounded-[32px] bg-black p-6 text-white lg:p-8">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-white text-black">
            <Target aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-lg font-extrabold">Start a session</p>
            <p className="text-sm text-white/60">
              Choose one task and protect the time.
            </p>
          </div>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
          <label className="min-w-0">
            <span className="sr-only">Task to focus on</span>
            <select
              value={selectedTaskId}
              onChange={(event) => onSelectTask(event.target.value)}
              className="h-12 w-full rounded-full border border-white/10 bg-white/10 px-4 text-sm font-semibold text-white outline-none transition focus-visible:ring-2 focus-visible:ring-white"
            >
              {focusableTasks.map((item) => (
                <option key={item.id} value={item.id} className="text-black">
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Focus duration</span>
            <select
              value={plannedMinutes}
              onChange={(event) => onSelectDuration(Number(event.target.value))}
              className="h-12 w-full rounded-full border border-white/10 bg-white/10 px-4 text-sm font-semibold text-white outline-none transition focus-visible:ring-2 focus-visible:ring-white"
            >
              {durationOptions.map((minutes) => (
                <option key={minutes} value={minutes} className="text-black">
                  {minutes} min
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button
          type="button"
          disabled={!selectedTaskId || pending}
          onClick={onStart}
          className="mt-4 h-12 w-full rounded-full bg-white text-black hover:bg-white/90"
        >
          {pending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Play aria-hidden="true" className="mr-2 size-4 fill-current" />
          )}
          Start focus
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-[32px] bg-black p-6 text-white lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-white/70">
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${paused ? "bg-amber-300" : "bg-emerald-300"}`}
          />
          {paused ? "Paused" : "In session"}
        </span>
        <span className="text-xs font-semibold text-white/55">
          {session.planned_minutes} minute plan
        </span>
      </div>

      <div className="mt-8 text-center">
        <p className="text-sm font-semibold text-white/60">
          {task?.title ?? "Task unavailable"}
        </p>
        {project ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-white/50">
            <FolderKanban aria-hidden="true" className="size-3.5" />
            {project.name}
          </p>
        ) : null}
        <p className="mt-6 font-mono text-6xl font-bold tabular-nums tracking-tight sm:text-7xl">
          {formatClock(remainingSeconds)}
        </p>
        <p className="mt-3 text-sm text-white/55">
          {timeFinished
            ? "Your planned time is complete. Finish when you are ready."
            : `${formatClock(elapsedSeconds)} focused`}
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        {paused ? (
          <Button
            type="button"
            disabled={pending}
            onClick={onResume}
            className="h-11 flex-1 rounded-full bg-white text-black hover:bg-white/90"
          >
            {pending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : (
              <RotateCcw aria-hidden="true" className="mr-2 size-4" />
            )}
            Resume
          </Button>
        ) : (
          <Button
            type="button"
            disabled={pending}
            onClick={onPause}
            className="h-11 flex-1 rounded-full bg-white text-black hover:bg-white/90"
          >
            {pending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : (
              <Pause aria-hidden="true" className="mr-2 size-4 fill-current" />
            )}
            Pause
          </Button>
        )}
        <Button
          type="button"
          disabled={pending}
          onClick={onComplete}
          className="h-11 flex-1 rounded-full bg-white/10 text-white hover:bg-white/20"
        >
          <CheckCircle2 aria-hidden="true" className="mr-2 size-4" />
          Finish session
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={onAbandon}
          className="h-11 rounded-full text-white/70 hover:bg-white/10 hover:text-white"
        >
          <X aria-hidden="true" className="mr-2 size-4" />
          Cancel
        </Button>
      </div>
    </div>
  );
}

function FocusStatistics({ stats }: { stats: FocusData["stats"] | undefined }) {
  const items = [
    { label: "Today", value: formatMinutes(stats?.focusMinutesToday ?? 0) },
    {
      label: "This week",
      value: formatMinutes(stats?.focusMinutesThisWeek ?? 0),
    },
    {
      label: "Completed",
      value: String(stats?.completedSessionsThisWeek ?? 0),
    },
  ];

  return (
    <aside className="rounded-[30px] bg-velora-linen p-5 lg:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Momentum
      </p>
      <div className="mt-5 space-y-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="border-b border-black/[0.06] pb-4 last:border-0 last:pb-0"
          >
            <p className="text-xs font-semibold text-muted-foreground">
              {item.label}
            </p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
              {item.value}
            </p>
          </div>
        ))}
      </div>
    </aside>
  );
}

function FocusHistory({
  history,
  projects,
  tasks,
}: {
  history: FocusSession[];
  projects: ProjectSummary[];
  tasks: Task[];
}) {
  return (
    <DashboardCard className="p-6 lg:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-velora-linen text-foreground">
          <History aria-hidden="true" className="size-4" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Focus history
          </p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-foreground">
            Your recent sessions
          </h2>
        </div>
      </div>

      {history.length ? (
        <ul className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {history.map((session) => {
            const task = sessionTask(session, tasks);
            const project = projectForTask(task, projects);

            return (
              <li
                key={session.id}
                className="rounded-[26px] bg-velora-linen p-4 transition hover:bg-black/[0.045]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">
                      {task?.title ?? "Task unavailable"}
                    </p>
                    <p className="mt-1 text-xs font-medium text-muted-foreground">
                      {formatHistoryDate(session.ended_at)}
                      {project ? ` · ${project.name}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                    {session.status === "completed" ? "Finished" : "Stopped"}
                  </span>
                </div>
                <p className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                  <Clock3
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                  {formatMinutes(session.completed_minutes)}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6 rounded-[26px] border border-dashed border-black/[0.12] bg-velora-linen px-5 py-8 text-center">
          <History
            aria-hidden="true"
            className="mx-auto size-5 text-muted-foreground"
          />
          <p className="mt-3 text-sm font-bold text-foreground">
            No focus sessions yet.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Start focusing to build your history.
          </p>
        </div>
      )}
    </DashboardCard>
  );
}

function FocusSkeleton() {
  return (
    <div
      className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
      role="status"
      aria-label="Loading focus sessions"
    >
      <div className="velora-skeleton h-[330px] rounded-lg" />
      <div className="velora-skeleton h-[330px] rounded-lg" />
      <span className="sr-only">Loading focus sessions</span>
    </div>
  );
}
