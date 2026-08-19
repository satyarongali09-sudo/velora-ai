import type { SupabaseClient } from "@supabase/supabase-js";

import type { StartFocusSessionInput } from "@/features/focus/schemas";
import type { FocusSession } from "@/features/focus/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type FocusSessionUpdate =
  Database["public"]["Tables"]["focus_sessions"]["Update"];

const focusSessionColumns =
  "id, user_id, task_id, intention, status, planned_minutes, started_at, ended_at, completed_minutes, created_at, updated_at, deleted_at";

function totalCompletedMinutes(session: FocusSession, now: Date) {
  if (session.status !== "active" || !session.started_at) {
    return session.completed_minutes;
  }

  const activeMinutes = Math.max(
    0,
    Math.floor(
      (now.getTime() - new Date(session.started_at).getTime()) / 60_000,
    ),
  );

  return session.completed_minutes + activeMinutes;
}

export class FocusSessionRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listOpenForUser(
    userId: string,
    limit?: number,
  ): Promise<FocusSession[]> {
    let query = this.client
      .from("focus_sessions")
      .select(focusSessionColumns)
      .eq("user_id", userId)
      .in("status", ["active", "planned"])
      .is("deleted_at", null)
      .order("updated_at", { ascending: false });

    if (limit !== undefined) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    return throwIfSupabaseError((data ?? []) as FocusSession[], error);
  }

  async listHistoryForUser(
    userId: string,
    limit = 24,
  ): Promise<FocusSession[]> {
    const { data, error } = await this.client
      .from("focus_sessions")
      .select(focusSessionColumns)
      .eq("user_id", userId)
      .in("status", ["completed", "abandoned"])
      .is("deleted_at", null)
      .order("ended_at", { ascending: false })
      .limit(limit);

    return throwIfSupabaseError((data ?? []) as FocusSession[], error);
  }

  async listCompletedSinceForUser(
    userId: string,
    since: string,
  ): Promise<FocusSession[]> {
    const { data, error } = await this.client
      .from("focus_sessions")
      .select(focusSessionColumns)
      .eq("user_id", userId)
      .eq("status", "completed")
      .is("deleted_at", null)
      .gte("ended_at", since)
      .order("ended_at", { ascending: false });

    return throwIfSupabaseError((data ?? []) as FocusSession[], error);
  }

  async startForUser(
    userId: string,
    input: StartFocusSessionInput,
  ): Promise<FocusSession> {
    const { data, error } = await this.client
      .from("focus_sessions")
      .insert({
        user_id: userId,
        task_id: input.taskId,
        intention: input.intention?.trim() || null,
        planned_minutes: input.plannedMinutes,
        status: "active",
        started_at: new Date().toISOString(),
      })
      .select(focusSessionColumns)
      .single();

    return throwIfSupabaseError(data as FocusSession, error);
  }

  async pauseForUser(userId: string, id: string): Promise<FocusSession> {
    const session = await this.findForUser(userId, id, "active");
    const update: FocusSessionUpdate = {
      status: "planned",
      started_at: null,
      completed_minutes: totalCompletedMinutes(session, new Date()),
    };

    return this.updateOpenSession(userId, id, update, "active");
  }

  async resumeForUser(userId: string, id: string): Promise<FocusSession> {
    await this.findForUser(userId, id, "planned");

    return this.updateOpenSession(
      userId,
      id,
      {
        status: "active",
        started_at: new Date().toISOString(),
      },
      "planned",
    );
  }

  async completeForUser(userId: string, id: string): Promise<FocusSession> {
    const session = await this.findForUser(userId, id);
    const now = new Date();

    return this.updateOpenSession(
      userId,
      id,
      {
        status: "completed",
        ended_at: now.toISOString(),
        completed_minutes: totalCompletedMinutes(session, now),
      },
      session.status === "active" ? "active" : "planned",
    );
  }

  async abandonForUser(userId: string, id: string): Promise<FocusSession> {
    const session = await this.findForUser(userId, id);
    const now = new Date();

    return this.updateOpenSession(
      userId,
      id,
      {
        status: "abandoned",
        ended_at: now.toISOString(),
        completed_minutes: totalCompletedMinutes(session, now),
      },
      session.status === "active" ? "active" : "planned",
    );
  }

  private async findForUser(
    userId: string,
    id: string,
    expectedStatus?: "active" | "planned",
  ): Promise<FocusSession> {
    let query = this.client
      .from("focus_sessions")
      .select(focusSessionColumns)
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null);

    if (expectedStatus) {
      query = query.eq("status", expectedStatus);
    } else {
      query = query.in("status", ["active", "planned"]);
    }

    const { data, error } = await query.maybeSingle();
    const session = throwIfSupabaseError(data as FocusSession | null, error);

    if (!session) {
      throw new Error("Focus session not found or no longer available.");
    }

    return session;
  }

  private async updateOpenSession(
    userId: string,
    id: string,
    update: FocusSessionUpdate,
    expectedStatus: "active" | "planned",
  ): Promise<FocusSession> {
    const { data, error } = await this.client
      .from("focus_sessions")
      .update(update)
      .eq("id", id)
      .eq("user_id", userId)
      .eq("status", expectedStatus)
      .is("deleted_at", null)
      .select(focusSessionColumns)
      .maybeSingle();

    const session = throwIfSupabaseError(data as FocusSession | null, error);

    if (!session) {
      throw new Error("Focus session not found or no longer available.");
    }

    return session;
  }
}
