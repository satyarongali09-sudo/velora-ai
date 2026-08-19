import "server-only";

import type { ContextBuilder } from "@/server/ai/ask-velora-core";
import {
  ContextEngine,
  ContextEngineError,
  type ContextCandidate,
  type ContextRequest,
  type ContextResult,
  type ContextSource,
  type ContextSourceCollector,
} from "@/server/context/context-engine";
import { listDemoEmails } from "@/server/demo/demo-emails";
import { isDemoModeEnabled } from "@/server/demo/demo-mode";
import {
  getDemoCalendarData,
  getDemoFinanceData,
  getDemoFocusData,
  getDemoHabitData,
  getDemoHealthData,
  getDemoKnowledgeData,
  getDemoMemoryData,
  getDemoProjects,
  getDemoSubscriptionsData,
  getDemoTasks,
} from "@/server/demo/demo-workspace";

function dayRange(targetDate?: string) {
  const start = targetDate ? new Date(`${targetDate}T00:00:00.000Z`) : new Date();
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

function candidate(
  id: string,
  content: string,
  relevance: string,
  rank = 70,
): ContextCandidate {
  return { id, content, relevance, rank, metadata: { demo: true } };
}

class DemoContextCollector implements ContextSourceCollector {
  async collect(
    source: ContextSource,
    request: ContextRequest,
  ): Promise<ContextCandidate[]> {
    switch (source) {
      case "task":
        return getDemoTasks()
          .filter((task) => task.status !== "completed" && task.status !== "cancelled")
          .map((task) =>
            candidate(
              task.id,
              `${task.title}${task.due_at ? ` - due ${task.due_at}` : ""}`,
              "Demo task",
              task.priority === "critical" ? 100 : task.priority === "high" ? 90 : 70,
            ),
          );
      case "project":
        return getDemoProjects().map((project) =>
          candidate(
            project.id,
            `${project.name} - ${project.description ?? "Active project"}`,
            "Demo project",
            80,
          ),
        );
      case "calendar":
        return getDemoCalendarData(dayRange(request.targetDate)).events.map((event) =>
          candidate(
            event.id,
            `${event.title} - ${event.starts_at} to ${event.ends_at}`,
            "Demo calendar event",
            90,
          ),
        );
      case "focus":
        return getDemoFocusData().history.map((session) =>
          candidate(
            session.id,
            `${session.intention ?? "Focus session"} - ${session.completed_minutes} minutes completed`,
            "Demo focus session",
          ),
        );
      case "habit":
        return getDemoHabitData(request.targetDate).habits.map((habit) =>
          candidate(
            habit.id,
            `${habit.name} - ${habit.description ?? habit.frequency}`,
            "Demo habit",
          ),
        );
      case "finance":
        return getDemoFinanceData().transactions.map((record) =>
          candidate(
            record.id,
            `${record.record_type}: ${record.amount} ${record.currency} - ${record.category ?? "uncategorized"}`,
            "Demo finance record",
          ),
        );
      case "health":
        return getDemoHealthData().records.map((record) =>
          candidate(
            record.id,
            `${record.record_type}: ${record.value ?? "not recorded"}${record.unit ? ` ${record.unit}` : ""}`,
            "Demo health record",
          ),
        );
      case "knowledge":
        return getDemoKnowledgeData(request.query).notes.map((note) =>
          candidate(note.id, `${note.title} - ${note.content}`, "Demo note", note.is_pinned ? 90 : 70),
        );
      case "memory":
        return getDemoMemoryData(request.query).memories.map((memory) =>
          candidate(
            memory.id,
            `${memory.summary} - ${memory.details ?? ""}`,
            "Demo memory",
            memory.importance * 20,
          ),
        );
      case "subscription":
        return getDemoSubscriptionsData().subscriptions.map((subscription) =>
          candidate(
            subscription.id,
            `${subscription.service} ${subscription.plan ?? ""} - ${subscription.price} ${subscription.currency} ${subscription.billing_frequency}`,
            "Demo subscription",
          ),
        );
      case "email":
        return listDemoEmails({
          filter: "all",
          page: 0,
          pageSize: 20,
          query: request.query ?? "",
        }).messages.map((email) =>
          candidate(
            email.id,
            `From ${email.sender}; subject: ${email.subject}; received: ${email.received_at}; excerpt: ${email.snippet ?? ""}`,
            "Clearly labelled demo email",
            email.importance === "high" ? 100 : email.status === "unread" ? 85 : 70,
          ),
        );
      case "integration":
      case "preference":
      case "weather":
        return [];
    }
  }
}

export class DemoResilientContextBuilder implements ContextBuilder {
  constructor(private readonly primary: ContextBuilder) {}

  async buildContext(input: ContextRequest): Promise<ContextResult> {
    try {
      const context = await this.primary.buildContext(input);
      if (!isDemoModeEnabled() || context.items.length > 0) return context;
    } catch (error) {
      if (
        !isDemoModeEnabled() ||
        (error instanceof ContextEngineError && error.code === "UNAUTHENTICATED")
      ) {
        throw error;
      }

      console.warn("Velora context demo fallback activated", {
        code: error instanceof ContextEngineError ? error.code : "UNKNOWN",
        kind: error instanceof Error ? error.name : "unknown",
      });
    }

    return new ContextEngine(new DemoContextCollector()).build(
      "demo-user",
      input,
    );
  }
}
