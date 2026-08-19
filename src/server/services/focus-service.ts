import type { SupabaseClient } from "@supabase/supabase-js";

import type { StartFocusSessionInput } from "@/features/focus/schemas";
import type {
  FocusData,
  FocusSession,
  FocusStats,
} from "@/features/focus/types";
import { FocusSessionRepository } from "@/server/repositories/focus-session-repository";
import { TaskRepository } from "@/server/repositories/task-repository";
import type { Database } from "@/types/supabase";

function getUtcDayStart(date: Date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function getUtcWeekStart(date: Date) {
  const start = getUtcDayStart(date);
  const mondayOffset = (start.getUTCDay() + 6) % 7;
  start.setUTCDate(start.getUTCDate() - mondayOffset);
  return start;
}

function summarize(sessions: FocusSession[], todayStart: Date): FocusStats {
  const focusMinutesThisWeek = sessions.reduce(
    (sum, session) => sum + session.completed_minutes,
    0,
  );
  const focusMinutesToday = sessions
    .filter(
      (session) =>
        session.ended_at &&
        new Date(session.ended_at).getTime() >= todayStart.getTime(),
    )
    .reduce((sum, session) => sum + session.completed_minutes, 0);

  return {
    completedSessionsThisWeek: sessions.length,
    focusMinutesThisWeek,
    focusMinutesToday,
  };
}

export class FocusService {
  private readonly focusSessions: FocusSessionRepository;
  private readonly tasks: TaskRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.focusSessions = new FocusSessionRepository(client);
    this.tasks = new TaskRepository(client);
  }

  async listFocusData(): Promise<FocusData> {
    const userId = await this.getCurrentUserId();
    const now = new Date();
    const todayStart = getUtcDayStart(now);
    const weekStart = getUtcWeekStart(now);
    const [openSessions, history, completedThisWeek] = await Promise.all([
      this.focusSessions.listOpenForUser(userId),
      this.focusSessions.listHistoryForUser(userId),
      this.focusSessions.listCompletedSinceForUser(
        userId,
        weekStart.toISOString(),
      ),
    ]);

    return {
      activeSession:
        openSessions.find((session) => session.status === "active") ?? null,
      pausedSession:
        openSessions.find((session) => session.status === "planned") ?? null,
      history,
      stats: summarize(completedThisWeek, todayStart),
    };
  }

  async startSession(input: StartFocusSessionInput): Promise<FocusSession> {
    const userId = await this.getCurrentUserId();
    const openSessions = await this.focusSessions.listOpenForUser(userId);

    if (openSessions.length) {
      throw new Error(
        "Finish, resume, or cancel your current focus session first.",
      );
    }

    const task = await this.tasks.findForUser(userId, input.taskId);

    if (task.status === "completed" || task.status === "cancelled") {
      throw new Error("Choose an open task for your focus session.");
    }

    return this.focusSessions.startForUser(userId, input);
  }

  async pauseSession(id: string): Promise<FocusSession> {
    return this.focusSessions.pauseForUser(await this.getCurrentUserId(), id);
  }

  async resumeSession(id: string): Promise<FocusSession> {
    const userId = await this.getCurrentUserId();
    const activeSessions = await this.focusSessions.listOpenForUser(userId);

    if (activeSessions.some((session) => session.status === "active")) {
      throw new Error(
        "Finish or pause your active focus session before resuming another.",
      );
    }

    return this.focusSessions.resumeForUser(userId, id);
  }

  async completeSession(id: string): Promise<FocusSession> {
    return this.focusSessions.completeForUser(
      await this.getCurrentUserId(),
      id,
    );
  }

  async abandonSession(id: string): Promise<FocusSession> {
    return this.focusSessions.abandonForUser(await this.getCurrentUserId(), id);
  }

  private async getCurrentUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getClaims();
    const userId = data?.claims?.sub;

    if (error || typeof userId !== "string") {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return userId;
  }
}
