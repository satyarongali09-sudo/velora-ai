import type { SupabaseClient } from "@supabase/supabase-js";

import type { CalendarEvent } from "@/features/calendar/types";
import type { FinanceRecord } from "@/features/finance/types";
import type { FocusSession } from "@/features/focus/types";
import type { Habit } from "@/features/habits/types";
import type { HealthRecord } from "@/features/health/types";
import type { IntegrationConnection } from "@/features/integrations/types";
import type { KnowledgeNote } from "@/features/knowledge/types";
import type { Memory } from "@/features/memory/types";
import type { Profile } from "@/features/profile/types";
import type { Project } from "@/features/projects/types";
import type { Subscription } from "@/features/subscriptions/types";
import type { Task } from "@/features/tasks/types";
import type { EmailMessage } from "@/features/email/types";
import { SupabaseRequestError } from "@/lib/supabase/errors";
import type {
  WeatherLocation,
  WeatherSnapshot,
} from "@/features/weather/types";
import { CalendarEventRepository } from "@/server/repositories/calendar-event-repository";
import { ConnectionRepository } from "@/server/repositories/connection-repository";
import { FinanceRecordRepository } from "@/server/repositories/finance-record-repository";
import { FocusSessionRepository } from "@/server/repositories/focus-session-repository";
import { HabitRepository } from "@/server/repositories/habit-repository";
import { HealthRecordRepository } from "@/server/repositories/health-record-repository";
import { KnowledgeNoteRepository } from "@/server/repositories/knowledge-note-repository";
import { MemoryRepository } from "@/server/repositories/memory-repository";
import { ProjectRepository } from "@/server/repositories/project-repository";
import { ProfileRepository } from "@/server/repositories/profile-repository";
import { SubscriptionRepository } from "@/server/repositories/subscription-repository";
import { TaskRepository } from "@/server/repositories/task-repository";
import { EmailMessageRepository } from "@/server/repositories/email-message-repository";
import { WeatherService } from "@/server/services/weather-service";
import { listDemoEmails } from "@/server/demo/demo-emails";
import { isDemoModeEnabled } from "@/server/demo/demo-mode";
import type { Database, Json } from "@/types/supabase";

import type {
  ContextCandidate,
  ContextRequest,
  ContextSource,
  ContextSourceCollector,
} from "./context-engine";
import { ContextEngineError } from "./context-engine";

const SOURCE_FETCH_LIMIT = 24;

function getUtcDayRange(targetDate?: string, now = new Date()) {
  const [year, month, day] = targetDate
    ? targetDate.split("-").map(Number)
    : [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()];
  const startsAt = new Date(Date.UTC(year, month - 1, day));
  const endsAt = new Date(startsAt);
  endsAt.setUTCDate(endsAt.getUTCDate() + 1);

  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() };
}

function clip(value: string | null, maximum = 360) {
  const normalized = value?.replace(/\s+/g, " ").trim() ?? "";
  if (maximum < 4) return normalized.slice(0, maximum);

  return normalized.length > maximum
    ? `${normalized.slice(0, maximum - 3).trimEnd()}...`
    : normalized;
}

function isDueTodayOrOverdue(
  task: Task,
  range: ReturnType<typeof getUtcDayRange>,
) {
  if (task.status === "in_progress") return true;

  return [task.due_at, task.scheduled_start_at].some(
    (value) => value !== null && value < range.endsAt,
  );
}

function taskCandidate(task: Task): ContextCandidate {
  return {
    id: task.id,
    rank:
      task.status === "in_progress"
        ? 100
        : task.priority === "critical"
          ? 90
          : 70,
    relevance:
      task.status === "in_progress"
        ? "Currently in progress"
        : task.due_at
          ? "Open task with a due date"
          : "Open task",
    content: [task.title, clip(task.description)].filter(Boolean).join(" - "),
    metadata: {
      status: task.status,
      priority: task.priority,
      dueAt: task.due_at,
      scheduledStartAt: task.scheduled_start_at,
      estimatedMinutes: task.estimated_minutes,
    },
  };
}

function projectCandidate(project: Project): ContextCandidate {
  return {
    id: project.id,
    rank: project.target_date ? 90 : 70,
    relevance: project.target_date
      ? "Active project with a target date"
      : "Active project",
    content: [project.name, clip(project.description)]
      .filter(Boolean)
      .join(" - "),
    metadata: { status: project.status, targetDate: project.target_date },
  };
}

function calendarCandidate(event: CalendarEvent): ContextCandidate {
  return {
    id: event.id,
    rank: event.is_busy ? 90 : 70,
    relevance: event.is_busy ? "Busy calendar event" : "Calendar event",
    content: [event.title, clip(event.description)].filter(Boolean).join(" - "),
    metadata: {
      startsAt: event.starts_at,
      endsAt: event.ends_at,
      isAllDay: event.is_all_day,
      isBusy: event.is_busy,
      status: event.status,
    },
  };
}

function habitCandidate(habit: Habit): ContextCandidate {
  return {
    id: habit.id,
    rank: 70,
    relevance: "Active habit",
    content: [habit.name, clip(habit.description)].filter(Boolean).join(" - "),
    metadata: { frequency: habit.frequency, targetCount: habit.target_count },
  };
}

function focusCandidate(session: FocusSession): ContextCandidate {
  return {
    id: session.id,
    rank: session.status === "active" ? 100 : 70,
    relevance:
      session.status === "active"
        ? "Active focus session"
        : "Recent focus session",
    content: session.intention || "Focus session",
    metadata: {
      status: session.status,
      plannedMinutes: session.planned_minutes,
      completedMinutes: session.completed_minutes,
      startedAt: session.started_at,
      endedAt: session.ended_at,
    },
  };
}

function financeCandidate(record: FinanceRecord): ContextCandidate {
  return {
    id: record.id,
    rank: 70,
    relevance: "Recent finance record",
    content: `${record.record_type}: ${record.amount} ${record.currency}${record.category ? ` - ${record.category}` : ""}`,
    metadata: {
      occurredAt: record.occurred_at,
      recordType: record.record_type,
    },
  };
}

function healthCandidate(record: HealthRecord): ContextCandidate {
  const value =
    record.value === null
      ? ""
      : `: ${record.value}${record.unit ? ` ${record.unit}` : ""}`;

  return {
    id: record.id,
    rank: 70,
    relevance: "Recent health record",
    content: `${record.record_type}${value}`,
    metadata: {
      recordedAt: record.recorded_at,
      recordType: record.record_type,
    },
  };
}

function knowledgeCandidate(note: KnowledgeNote): ContextCandidate {
  return {
    id: note.id,
    rank: note.is_pinned ? 90 : 70,
    relevance: note.is_pinned ? "Pinned search match" : "Search match",
    content: [note.title, clip(note.content)].filter(Boolean).join(" - "),
    metadata: { pinned: note.is_pinned, updatedAt: note.updated_at },
  };
}

function memoryCandidate(memory: Memory): ContextCandidate {
  return {
    id: memory.id,
    rank: memory.importance * 20,
    relevance: "Intentional memory matching the request",
    content: [memory.summary, clip(memory.details)].filter(Boolean).join(" - "),
    metadata: { importance: memory.importance, occurredAt: memory.occurred_at },
  };
}

function weatherCandidate(
  snapshot: WeatherSnapshot,
  targetDate?: string,
): ContextCandidate | null {
  const forecast = targetDate
    ? snapshot.daily.find((day) => day.date === targetDate)
    : snapshot.daily[0];

  if (!forecast) return null;

  const higherRainRiskHours = snapshot.hourly
    .filter(
      (hour) =>
        hour.time.startsWith(forecast.date) &&
        hour.precipitationProbability >= 50,
    )
    .slice(0, 6)
    .map(
      (hour) =>
        `${hour.time.slice(11, 16)} ${Math.round(hour.precipitationProbability)}%`,
    );

  const facts = [
    `${snapshot.location.name} forecast for ${forecast.date}: ${forecast.condition}`,
    `high ${Math.round(forecast.highC)}°C`,
    `low ${Math.round(forecast.lowC)}°C`,
    `maximum rain probability ${Math.round(forecast.precipitationProbability)}%`,
    higherRainRiskHours.length
      ? `higher rain-risk hours: ${higherRainRiskHours.join(", ")}`
      : null,
    "Forecast data can change",
  ];

  return {
    id: `weather-${forecast.date}`,
    rank: snapshot.advisory?.level === "warning" ? 100 : 80,
    relevance: "Time-bound local weather forecast",
    content: facts.filter(Boolean).join("; "),
    metadata: {
      condition: forecast.condition,
      date: forecast.date,
      highC: forecast.highC,
      lowC: forecast.lowC,
      precipitationProbability: forecast.precipitationProbability,
      timezone: snapshot.location.timezone,
    },
  };
}

function scalarPreferences(preferences: Profile["preferences"]) {
  if (
    !preferences ||
    typeof preferences !== "object" ||
    Array.isArray(preferences)
  ) {
    return [];
  }

  return Object.entries(preferences)
    .filter(
      ([key, value]) =>
        !/(api.?key|password|secret|token)/i.test(key) &&
        (typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean"),
    )
    .slice(0, 12)
    .map(([key, value]) => `${key}: ${String(value)}`);
}

function preferenceCandidate(profile: Profile): ContextCandidate | null {
  const preferences = scalarPreferences(profile.preferences);
  if (!preferences.length) return null;

  return {
    id: "profile-preferences",
    rank: 90,
    relevance: "Saved user preferences",
    content: preferences.join("; "),
    metadata: { preferenceCount: preferences.length },
  };
}

function integrationCandidate(
  connection: IntegrationConnection,
): ContextCandidate {
  return {
    id: `integration-${connection.provider}`,
    rank: connection.status === "active" ? 90 : 60,
    relevance:
      connection.status === "active"
        ? "Connected integration"
        : "Integration connection status",
    content: `${connection.display_name} (${connection.provider}) is ${connection.status}.`,
    metadata: {
      provider: connection.provider,
      status: connection.status,
      lastSyncedAt: connection.last_synced_at,
    },
  };
}

function listValue(value: Json) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function emailCandidate(email: EmailMessage): ContextCandidate {
  const date = email.received_at
    ? new Date(email.received_at).toISOString().slice(0, 16).replace("T", " ")
    : "unknown date";
  const excerpt = clip(email.body_text ?? email.snippet, 700);

  return {
    id: email.id,
    rank:
      email.importance === "high" ? 100 : email.status === "unread" ? 85 : 70,
    relevance:
      email.importance === "high"
        ? "Important synced email"
        : "Synced email search match",
    content: [
      `From ${clip(email.sender, 180) || "unknown sender"}`,
      `subject: ${clip(email.subject, 240) || "(no subject)"}`,
      `received: ${date}`,
      excerpt ? `excerpt: ${excerpt}` : null,
    ]
      .filter(Boolean)
      .join("; "),
    metadata: {
      receivedAt: email.received_at,
      sender: clip(email.sender, 180),
      status: email.status,
      importance: email.importance,
      recipientCount: listValue(email.recipients).length,
    },
  };
}

function subscriptionCandidate(subscription: Subscription): ContextCandidate {
  return {
    id: `subscription-${subscription.service}`,
    rank: subscription.next_billing_date ? 90 : 70,
    relevance: subscription.next_billing_date
      ? "Tracked subscription with a renewal date"
      : "Tracked subscription",
    content: [
      subscription.service,
      subscription.plan,
      `${subscription.price} ${subscription.currency}`,
      subscription.billing_frequency,
      subscription.next_billing_date
        ? `renews ${subscription.next_billing_date}`
        : null,
      subscription.status,
    ]
      .filter(Boolean)
      .join(" - "),
    metadata: {
      billingFrequency: subscription.billing_frequency,
      currency: subscription.currency,
      nextBillingDate: subscription.next_billing_date,
      status: subscription.status,
    },
  };
}

export class VeloraContextCollector implements ContextSourceCollector {
  private readonly calendarEvents: CalendarEventRepository;
  private readonly connections: ConnectionRepository;
  private readonly finance: FinanceRecordRepository;
  private readonly focus: FocusSessionRepository;
  private readonly habits: HabitRepository;
  private readonly health: HealthRecordRepository;
  private readonly knowledge: KnowledgeNoteRepository;
  private readonly memories: MemoryRepository;
  private readonly projects: ProjectRepository;
  private readonly profiles: ProfileRepository;
  private readonly subscriptions: SubscriptionRepository;
  private readonly tasks: TaskRepository;
  private readonly emails: EmailMessageRepository;
  private readonly weather = new WeatherService();

  constructor(
    client: SupabaseClient<Database>,
    private readonly weatherLocation: WeatherLocation | null = null,
  ) {
    this.calendarEvents = new CalendarEventRepository(client);
    this.connections = new ConnectionRepository(client);
    this.finance = new FinanceRecordRepository(client);
    this.focus = new FocusSessionRepository(client);
    this.habits = new HabitRepository(client);
    this.health = new HealthRecordRepository(client);
    this.knowledge = new KnowledgeNoteRepository(client);
    this.memories = new MemoryRepository(client);
    this.projects = new ProjectRepository(client);
    this.profiles = new ProfileRepository(client);
    this.subscriptions = new SubscriptionRepository(client);
    this.tasks = new TaskRepository(client);
    this.emails = new EmailMessageRepository(client);
  }

  async collect(
    source: ContextSource,
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]> {
    switch (source) {
      case "task":
        return this.collectTasks(request, userId);
      case "project":
        return this.collectProjects(request, userId);
      case "calendar":
        return this.collectCalendar(userId, request.targetDate);
      case "focus":
        return this.collectFocus(request, userId);
      case "habit":
        return (await this.habits.listForUser(userId, SOURCE_FETCH_LIMIT)).map(
          habitCandidate,
        );
      case "finance":
        return (await this.finance.listForUser(userId, SOURCE_FETCH_LIMIT)).map(
          financeCandidate,
        );
      case "health":
        return (await this.health.listForUser(userId, SOURCE_FETCH_LIMIT)).map(
          healthCandidate,
        );
      case "knowledge":
        return this.collectKnowledge(request, userId);
      case "memory":
        return this.collectMemories(request, userId);
      case "weather":
        return this.collectWeather(request);
      case "preference":
        return this.collectPreferences(userId);
      case "integration":
        return this.collectIntegrations(userId);
      case "subscription":
        return this.collectSubscriptions(userId);
      case "email":
        return this.collectEmails(request, userId);
    }
  }

  private async collectTasks(
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]> {
    if (request.scope === "task_help" && request.taskId) {
      return [
        taskCandidate(await this.tasks.findForUser(userId, request.taskId)),
      ];
    }

    if (request.scope === "project_help" && request.projectId) {
      return (
        await this.tasks.listForProjectForUser(
          userId,
          request.projectId,
          SOURCE_FETCH_LIMIT,
        )
      ).map(taskCandidate);
    }

    const range = getUtcDayRange(request.targetDate);
    return (await this.tasks.listOpenForContext(userId, SOURCE_FETCH_LIMIT))
      .filter((task) => isDueTodayOrOverdue(task, range))
      .map(taskCandidate);
  }

  private async collectProjects(
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]> {
    if (request.scope === "project_help" && request.projectId) {
      return [
        projectCandidate(
          await this.projects.findForUser(userId, request.projectId),
        ),
      ];
    }

    if (request.scope === "task_help" && request.taskId) {
      const task = await this.tasks.findForUser(userId, request.taskId);
      if (!task.project_id) return [];

      return [
        projectCandidate(
          await this.projects.findForUser(userId, task.project_id),
        ),
      ];
    }

    return (
      await this.projects.listActiveForContext(userId, SOURCE_FETCH_LIMIT)
    ).map(projectCandidate);
  }

  private async collectCalendar(
    userId: string,
    targetDate?: string,
  ): Promise<ContextCandidate[]> {
    return (
      await this.calendarEvents.listForUserInRange(
        userId,
        getUtcDayRange(targetDate),
        SOURCE_FETCH_LIMIT,
      )
    ).map(calendarCandidate);
  }

  private async collectFocus(
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]> {
    const sessions =
      request.scope === "habit_review"
        ? await this.focus.listHistoryForUser(userId, SOURCE_FETCH_LIMIT)
        : await this.focus.listOpenForUser(userId, SOURCE_FETCH_LIMIT);

    return sessions.map(focusCandidate);
  }

  private async collectKnowledge(
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]> {
    if (!request.query?.trim()) return [];

    return (
      await this.knowledge.searchForUser(
        userId,
        request.query,
        SOURCE_FETCH_LIMIT,
      )
    ).map(knowledgeCandidate);
  }

  private async collectMemories(
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]> {
    if (!request.query?.trim()) return [];

    return (
      await this.memories.searchForUser(
        userId,
        request.query,
        SOURCE_FETCH_LIMIT,
      )
    ).map(memoryCandidate);
  }

  private async collectWeather(
    request: ContextRequest,
  ): Promise<ContextCandidate[]> {
    if (!this.weatherLocation) return [];

    const candidate = weatherCandidate(
      await this.weather.getWeatherSnapshot(this.weatherLocation),
      request.targetDate,
    );

    return candidate ? [candidate] : [];
  }

  private async collectPreferences(
    userId: string,
  ): Promise<ContextCandidate[]> {
    const profile = await this.profiles.findById(userId);
    const candidate = profile ? preferenceCandidate(profile) : null;

    return candidate ? [candidate] : [];
  }

  private async collectIntegrations(
    userId: string,
  ): Promise<ContextCandidate[]> {
    return (await this.connections.listForUser(userId)).map(
      integrationCandidate,
    );
  }

  private async collectSubscriptions(
    userId: string,
  ): Promise<ContextCandidate[]> {
    try {
      return (await this.subscriptions.listForUser(userId)).map(
        subscriptionCandidate,
      );
    } catch (error) {
      // The local migration may not exist in a hosted environment yet. Missing
      // data stays unavailable rather than causing invented subscription facts.
      if (error instanceof SupabaseRequestError && error.code === "PGRST205") {
        return [];
      }

      throw error;
    }
  }

  private async collectEmails(
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]> {
    const requireGmail = request.scope === "email_review";
    const connection = await this.connections.findGmailForUser(userId);
    if (
      !connection ||
      connection.status !== "active" ||
      !connection.credential_reference
    ) {
      if (isDemoModeEnabled()) {
        return listDemoEmails({
          filter: "all",
          page: 0,
          pageSize: SOURCE_FETCH_LIMIT,
          query: request.query?.trim() ?? "",
        }).messages.map(emailCandidate);
      }
      if (!requireGmail) return [];
      throw new ContextEngineError(
        "GMAIL_NOT_CONNECTED",
        "Gmail is not connected for this user.",
      );
    }

    const query = request.query?.trim() ?? "";
    let emails: EmailMessage[];

    try {
      emails = query
        ? await this.emails.searchForContext(userId, query, SOURCE_FETCH_LIMIT)
        : await this.emails.listRecentForContext(userId, SOURCE_FETCH_LIMIT);
    } catch (error) {
      if (error instanceof SupabaseRequestError && error.code === "PGRST205") {
        console.error("Gmail context source unavailable", {
          code: "GMAIL_MESSAGE_STORAGE_MISSING",
        });
        if (isDemoModeEnabled()) {
          return listDemoEmails({
            filter: "all",
            page: 0,
            pageSize: SOURCE_FETCH_LIMIT,
            query,
          }).messages.map(emailCandidate);
        }
        if (!requireGmail) return [];
        throw new ContextEngineError(
          "GMAIL_MESSAGE_STORAGE_MISSING",
          "Gmail message storage is not available.",
        );
      }

      throw error;
    }

    if (emails.length) return emails.map(emailCandidate);

    if (isDemoModeEnabled()) {
      return listDemoEmails({
        filter: "all",
        page: 0,
        pageSize: SOURCE_FETCH_LIMIT,
        query,
      }).messages.map(emailCandidate);
    }

    if (await this.emails.countForConnection(userId, connection.id)) {
      return [];
    }

    if (!requireGmail) return [];

    throw new ContextEngineError(
      "GMAIL_NO_SYNCED_MESSAGES",
      "Gmail is connected but no messages have been synced.",
    );
  }
}
