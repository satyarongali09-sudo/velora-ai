"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Mail,
  MessageCircle,
  Target,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { VeloraMark } from "@/components/velora/velora-logo";
import { useCalendarQuery } from "@/features/calendar/hooks/use-calendar-query";
import type { CalendarEvent, CalendarRange } from "@/features/calendar/types";
import { useEmailQuery } from "@/features/email/hooks/use-email-query";
import { useHabitsQuery } from "@/features/habits/hooks/use-habits-query";
import { useIntegrationsQuery } from "@/features/integrations/hooks/use-integrations-query";
import { useTasksQuery } from "@/features/tasks/hooks/use-tasks-query";
import type { Task } from "@/features/tasks/types";
import { HomeWeather } from "@/features/weather/components/home-weather";
import type {
  WeatherLocation,
  WeatherSnapshot,
} from "@/features/weather/types";
import { useAppStore } from "@/stores/use-app-store";

type VeloraDashboardProps = {
  initialTasks: Task[];
  initialTasksError?: string;
  initialWeather: WeatherSnapshot | null;
  initialWeatherError?: string;
  initialWeatherLocation: WeatherLocation | null;
  taskOwnerId: string;
};

function isOpen(task: Task) {
  return task.status !== "completed" && task.status !== "cancelled";
}

function taskTime(task: Task) {
  const value = task.scheduled_start_at ?? task.due_at;
  if (!value) return "Any time";

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function taskOrder(task: Task) {
  const value = task.scheduled_start_at ?? task.due_at;
  return value ? Date.parse(value) : Number.MAX_SAFE_INTEGER;
}

function homeDateContext(date: Date): {
  dateKey: string;
  range: CalendarRange;
} {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  return {
    dateKey: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
    range: {
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
    },
  };
}

function eventTime(event: CalendarEvent) {
  if (event.is_all_day) return "All day";

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(event.starts_at));
}

function emailTime(value: string | null) {
  if (!value) return "Unknown date";

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
  }).format(new Date(value));
}

function HomeSummarySkeleton({ label }: { label: string }) {
  return (
    <div className="mt-5 space-y-3" role="status" aria-label={label}>
      <div className="velora-skeleton h-3.5 w-2/3 rounded" />
      <div className="velora-skeleton h-3.5 w-1/2 rounded" />
      <div className="velora-skeleton h-3.5 w-5/6 rounded" />
    </div>
  );
}

function HomeSummaryEmpty({
  action,
  actionLabel,
  copy,
}: {
  action: () => void;
  actionLabel: string;
  copy: string;
}) {
  return (
    <div className="mt-5">
      <p className="text-sm leading-6 text-muted-foreground">{copy}</p>
      <button
        type="button"
        className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={action}
      >
        {actionLabel}
        <ArrowRight aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function VeloraDashboard({
  initialTasks,
  initialTasksError,
  initialWeather,
  initialWeatherError,
  initialWeatherLocation,
  taskOwnerId,
}: VeloraDashboardProps) {
  const setActiveModule = useAppStore((state) => state.setActiveModule);
  const [today, setToday] = useState<ReturnType<typeof homeDateContext> | null>(
    null,
  );
  const tasksQuery = useTasksQuery({
    userId: taskOwnerId,
    initialTasks,
    initialError: initialTasksError,
  });
  const tasks = tasksQuery.data ?? initialTasks;
  const openTasks = tasks.filter(isOpen).sort((left, right) => {
    const priority = { critical: 0, high: 1, medium: 2, low: 3 };
    return (
      priority[left.priority] - priority[right.priority] ||
      taskOrder(left) - taskOrder(right)
    );
  });
  const completedCount = tasks.filter(
    (task) => task.status === "completed",
  ).length;
  const nextTask =
    openTasks.find((task) => task.status === "in_progress") ?? openTasks[0];
  const agenda = [...openTasks]
    .sort((left, right) => taskOrder(left) - taskOrder(right))
    .slice(0, 4);
  const calendarQuery = useCalendarQuery(taskOwnerId, today?.range ?? null);
  const habitsQuery = useHabitsQuery(taskOwnerId, today?.dateKey ?? null);
  const integrationsQuery = useIntegrationsQuery(taskOwnerId);
  const gmailDiagnostics = integrationsQuery.data?.gmailDiagnostics;
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const canReadEmails =
    demoMode ||
    (gmailDiagnostics?.connection === "connected" &&
      gmailDiagnostics.migration === "present");
  const emailsQuery = useEmailQuery(
    taskOwnerId,
    { filter: "recent", page: 0, pageSize: 10, query: "" },
    { enabled: canReadEmails },
  );
  const upcomingEvents = useMemo(
    () =>
      (calendarQuery.data?.events ?? [])
        .filter((event) => event.status !== "cancelled")
        .sort(
          (left, right) =>
            Date.parse(left.starts_at) - Date.parse(right.starts_at),
        )
        .slice(0, 3),
    [calendarQuery.data?.events],
  );
  const recentEmails = (emailsQuery.data?.messages ?? []).slice(0, 3);

  useEffect(() => {
    setToday(homeDateContext(new Date()));
  }, []);

  return (
    <motion.div
      className="space-y-9"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <section className="pt-3 sm:pt-5" aria-labelledby="home-heading">
        <p className="section-eyebrow text-primary">Velora today</p>
        <h1
          id="home-heading"
          className="mt-2 max-w-3xl text-[2rem] font-semibold leading-[1.12] sm:text-[2.5rem]"
        >
          Here&apos;s what matters today.
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted-foreground sm:text-base">
          A quiet view of your next commitment, today&apos;s plan, and the
          context Velora can help you understand.
        </p>
      </section>

      <button
        type="button"
        onClick={() => setActiveModule("ai")}
        className="surface-panel interactive-surface group flex min-h-[76px] w-full items-center gap-3 px-4 text-left hover:bg-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <VeloraMark className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">
            Ask Velora
          </span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">
            What should I focus on, review, or prepare next?
          </span>
        </span>
        <ArrowRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
        />
      </button>

      {tasksQuery.isError ? (
        <div
          role="alert"
          className="surface-panel border-destructive/30 px-4 py-3 text-sm text-destructive"
        >
          Tasks are unavailable right now. Your other workspaces are still safe.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.75fr)]">
        <section
          className="surface-panel p-5 sm:p-6"
          aria-labelledby="agenda-heading"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="section-eyebrow">Today</p>
              <h2 id="agenda-heading" className="mt-1 text-xl font-semibold">
                Your agenda
              </h2>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setActiveModule("calendar")}
            >
              Calendar
            </Button>
          </div>

          {tasksQuery.isLoading ? (
            <div
              className="mt-5 space-y-2"
              role="status"
              aria-label="Loading agenda"
            >
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="velora-skeleton h-14 rounded-lg"
                />
              ))}
            </div>
          ) : agenda.length ? (
            <ul className="mt-5 divide-y divide-border">
              {agenda.map((task) => (
                <li
                  key={task.id}
                  className="flex min-h-16 items-center gap-4 py-3"
                >
                  <span className="w-16 shrink-0 text-xs font-medium text-muted-foreground">
                    {taskTime(task)}
                  </span>
                  <span
                    className="h-8 w-px shrink-0 bg-border"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {task.title}
                    </span>
                    <span className="mt-1 block text-xs capitalize text-muted-foreground">
                      {task.priority} priority
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="surface-subtle mt-5 px-5 py-8 text-center">
              <CheckCircle2
                aria-hidden="true"
                className="mx-auto size-5 text-primary"
              />
              <p className="mt-3 text-sm font-medium">
                Nothing is demanding your attention.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add a task when something matters.
              </p>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section
            className="surface-panel border-primary/15 bg-accent/20 p-5 shadow-velora-focus"
            aria-labelledby="focus-heading"
          >
            <div className="flex items-center gap-2 text-primary">
              <Target aria-hidden="true" className="size-4" />
              <p className="text-xs font-medium">Focus</p>
            </div>
            <h2
              id="focus-heading"
              className="mt-4 text-lg font-semibold leading-6"
            >
              {nextTask?.title ?? "Your focus space is clear."}
            </h2>
            <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 aria-hidden="true" className="size-3.5" />
                {nextTask?.estimated_minutes
                  ? `${nextTask.estimated_minutes} min`
                  : "Open session"}
              </span>
              {nextTask ? (
                <span className="capitalize">{nextTask.priority} priority</span>
              ) : null}
            </div>
            <Button
              type="button"
              className="mt-5 w-full"
              onClick={() => setActiveModule("focus")}
            >
              {nextTask ? "Start focus" : "Open focus"}
            </Button>
          </section>

          <HomeWeather
            initialError={initialWeatherError}
            initialLocation={initialWeatherLocation}
            initialWeather={initialWeather}
          />

          <section
            className="surface-subtle p-5"
            aria-labelledby="insight-heading"
          >
            <div className="flex items-center gap-2">
              <MessageCircle
                aria-hidden="true"
                className="size-4 text-primary"
              />
              <h2 id="insight-heading" className="text-sm font-semibold">
                Velora insight
              </h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {openTasks.length
                ? `You have ${openTasks.length} open ${openTasks.length === 1 ? "task" : "tasks"}. ${completedCount ? `${completedCount} completed so far.` : "Start with the smallest meaningful step."}`
                : "Your active list is clear. This may be a good moment to plan what comes next."}
            </p>
            <button
              type="button"
              className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setActiveModule("ai")}
            >
              Ask about my day
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </section>
        </div>
      </div>

      <section aria-label="Today at a glance">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="section-eyebrow">
              Your day
            </p>
            <h2 className="mt-1 text-xl font-semibold">At a glance</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Live from your private workspace
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <section
            className="surface-panel interactive-surface p-5"
            aria-labelledby="today-calendar-heading"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-primary">
                <CalendarDays aria-hidden="true" className="size-4" />
                <p className="text-xs font-medium">Calendar</p>
              </div>
              <button
                type="button"
                className="text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setActiveModule("calendar")}
              >
                Open
              </button>
            </div>
            <h3
              id="today-calendar-heading"
              className="mt-3 text-base font-semibold"
            >
              Upcoming today
            </h3>
            {!today || calendarQuery.isLoading ? (
              <HomeSummarySkeleton label="Loading today's calendar" />
            ) : calendarQuery.isError ? (
              <HomeSummaryEmpty
                action={() => void calendarQuery.refetch()}
                actionLabel="Try again"
                copy="Your calendar could not be loaded. Your saved events are safe."
              />
            ) : upcomingEvents.length ? (
              <ul className="mt-4 divide-y divide-border">
                {upcomingEvents.map((event) => (
                  <li
                    key={event.id}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="w-14 shrink-0 text-xs font-medium text-muted-foreground">
                      {eventTime(event)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {event.title}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <HomeSummaryEmpty
                action={() => setActiveModule("calendar")}
                actionLabel="Plan your day"
                copy="No events are scheduled for today."
              />
            )}
          </section>

          <section
            className="surface-panel interactive-surface p-5"
            aria-labelledby="today-habits-heading"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-primary">
                <CheckCircle2 aria-hidden="true" className="size-4" />
                <p className="text-xs font-medium">Habits</p>
              </div>
              <button
                type="button"
                className="text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setActiveModule("habits")}
              >
                Open
              </button>
            </div>
            <h3
              id="today-habits-heading"
              className="mt-3 text-base font-semibold"
            >
              Your rhythm
            </h3>
            {!today || habitsQuery.isLoading ? (
              <HomeSummarySkeleton label="Loading today's habits" />
            ) : habitsQuery.isError ? (
              <HomeSummaryEmpty
                action={() => void habitsQuery.refetch()}
                actionLabel="Try again"
                copy="Habits could not be loaded. Your check-ins are safe."
              />
            ) : habitsQuery.data?.stats.habitCount ? (
              <div className="mt-5">
                <p className="text-3xl font-semibold tabular-nums">
                  {habitsQuery.data.stats.completedToday}/
                  {habitsQuery.data.stats.habitCount}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  habits completed today
                </p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{
                      width: `${Math.round((habitsQuery.data.stats.completedToday / habitsQuery.data.stats.habitCount) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <HomeSummaryEmpty
                action={() => setActiveModule("habits")}
                actionLabel="Create a habit"
                copy="Build a small routine you want Velora to remember."
              />
            )}
          </section>

          <section
            className="surface-panel interactive-surface p-5"
            aria-labelledby="today-gmail-heading"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-primary">
                <Mail aria-hidden="true" className="size-4" />
                <p className="text-xs font-medium">Gmail</p>
              </div>
              <button
                type="button"
                className="text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() =>
                  setActiveModule(canReadEmails ? "email" : "integrations")
                }
              >
                {canReadEmails ? "Open" : "Manage"}
              </button>
            </div>
            <h3
              id="today-gmail-heading"
              className="mt-3 text-base font-semibold"
            >
              Recent messages
            </h3>
            {integrationsQuery.isLoading ||
            (canReadEmails && emailsQuery.isLoading) ? (
              <HomeSummarySkeleton label="Loading recent Gmail messages" />
            ) : integrationsQuery.isError ? (
              <HomeSummaryEmpty
                action={() => void integrationsQuery.refetch()}
                actionLabel="Try again"
                copy="Gmail status could not be loaded. Your connection is unchanged."
              />
            ) : !canReadEmails ? (
              <HomeSummaryEmpty
                action={() => setActiveModule("integrations")}
                actionLabel={
                  gmailDiagnostics?.connection === "disconnected"
                    ? "Connect Gmail"
                    : "View Gmail setup"
                }
                copy={
                  gmailDiagnostics?.connection === "disconnected"
                    ? "Connect Gmail when you want Velora to include your inbox."
                    : "Gmail message storage is not ready for your workspace yet."
                }
              />
            ) : emailsQuery.isError ? (
              <HomeSummaryEmpty
                action={
                  emailsQuery.error.name === "GMAIL_MESSAGE_STORAGE_MISSING"
                    ? () => setActiveModule("integrations")
                    : () => void emailsQuery.refetch()
                }
                actionLabel={
                  emailsQuery.error.name === "GMAIL_MESSAGE_STORAGE_MISSING"
                    ? "View Gmail setup"
                    : "Try again"
                }
                copy={
                  emailsQuery.error.name === "GMAIL_MESSAGE_STORAGE_MISSING"
                    ? "Gmail message storage is not deployed yet. Apply the Gmail email migration, then sync again."
                    : "Recent Gmail messages could not be loaded. Your saved inbox is unchanged."
                }
              />
            ) : recentEmails.length ? (
              <ul className="mt-4 divide-y divide-border">
                {recentEmails.map((message) => (
                  <li key={message.id} className="py-3 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setActiveModule("email")}
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm font-medium">
                          {message.sender || "Unknown sender"}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {emailTime(message.received_at)}
                        </span>
                      </span>
                      <span className="mt-1 block truncate text-sm text-muted-foreground">
                        {message.subject || "(No subject)"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <HomeSummaryEmpty
                action={() => setActiveModule("email")}
                actionLabel="Open Gmail"
                copy="Gmail is connected, but there are no synced messages yet."
              />
            )}
          </section>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-5 text-sm text-muted-foreground">
        <span>{completedCount} completed</span>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-2 font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setActiveModule("tasks")}
        >
          Review all tasks
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </section>
    </motion.div>
  );
}
