import type { SupabaseClient } from "@supabase/supabase-js";

import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { EmailListInput } from "@/features/email/schemas";
import type { EmailListData, EmailMessage } from "@/features/email/types";
import type { NormalizedEmail } from "@/server/integrations/gmail/types";
import { parseEmailSearchQuery } from "@/server/integrations/gmail/gmail-email-search";
import type { Database } from "@/types/supabase";

const emailColumns =
  "id, user_id, connection_id, provider, provider_message_id, provider_thread_id, sender, recipients, subject, received_at, snippet, body_text, labels, categories, attachments, importance, status, created_at, updated_at, deleted_at";

const publicEmailColumns =
  "id, provider, provider_message_id, provider_thread_id, sender, recipients, subject, received_at, snippet, body_text, labels, categories, attachments, importance, status, created_at, updated_at, deleted_at";

function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

function searchClauses(terms: readonly string[]) {
  return terms
    .flatMap((term) => {
      const pattern = searchPattern(term);
      return [
        `sender.ilike.${pattern}`,
        `subject.ilike.${pattern}`,
        `snippet.ilike.${pattern}`,
        `body_text.ilike.${pattern}`,
      ];
    })
    .join(",");
}

export class EmailMessageRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async upsertForConnection(
    userId: string,
    connectionId: string,
    emails: NormalizedEmail[],
  ) {
    if (!emails.length) return [];

    const { data, error } = await this.client
      .from("email_messages")
      .upsert(
        emails.map((email) => ({
          user_id: userId,
          connection_id: connectionId,
          provider: email.provider,
          provider_message_id: email.id,
          provider_thread_id: email.threadId,
          sender: email.sender,
          recipients: email.recipients,
          subject: email.subject,
          received_at: email.receivedAt,
          snippet: email.snippet,
          body_text: email.bodyText,
          labels: email.labels,
          categories: email.categories,
          attachments: email.attachments,
          importance: email.importance,
          status: email.status,
          deleted_at: null,
        })),
        { onConflict: "connection_id,provider_message_id" },
      )
      .select(emailColumns);

    return throwIfSupabaseError(data ?? [], error);
  }

  async listForUser(
    userId: string,
    input: EmailListInput,
  ): Promise<EmailListData> {
    const start = input.page * input.pageSize;
    const end = start + input.pageSize - 1;
    const search = parseEmailSearchQuery(input.query);
    let query = this.client
      .from("email_messages")
      .select(publicEmailColumns, { count: "exact" })
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("received_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .range(start, end);

    if (input.filter === "unread" || search.unread) {
      query = query.eq("status", "unread");
    }
    if (input.filter === "important" || search.important) {
      query = query.eq("importance", "high");
    }
    if (input.filter === "needs_reply") {
      query = query.contains("categories", ["NEEDS_REPLY"]);
    }
    if (search.sender)
      query = query.ilike("sender", searchPattern(search.sender));
    if (search.receivedAfter)
      query = query.gte("received_at", search.receivedAfter);
    if (search.receivedBefore)
      query = query.lt("received_at", search.receivedBefore);

    if (search.terms.length) {
      query = query.or(searchClauses(search.terms));
    }

    const { data, error, count } = await query;
    const messages = throwIfSupabaseError(
      (data ?? []) as EmailMessage[],
      error,
    );
    const totalCount = count ?? 0;

    return {
      source: "live",
      messages,
      totalCount,
      page: input.page,
      pageSize: input.pageSize,
      hasNextPage: start + messages.length < totalCount,
    };
  }

  async findForUser(userId: string, id: string): Promise<EmailMessage> {
    const { data, error } = await this.client
      .from("email_messages")
      .select(publicEmailColumns)
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .maybeSingle();
    const message = throwIfSupabaseError(data as EmailMessage | null, error);

    if (!message) {
      throw new Error("Email not found or no longer available.");
    }

    return message;
  }

  async searchForContext(
    userId: string,
    query: string,
    limit: number,
  ): Promise<EmailMessage[]> {
    const search = parseEmailSearchQuery(query);
    let request = this.client
      .from("email_messages")
      .select(publicEmailColumns)
      .eq("user_id", userId)
      .is("deleted_at", null);

    if (search.unread) request = request.eq("status", "unread");
    if (search.important) request = request.eq("importance", "high");
    if (search.sender)
      request = request.ilike("sender", searchPattern(search.sender));
    if (search.receivedAfter)
      request = request.gte("received_at", search.receivedAfter);
    if (search.receivedBefore)
      request = request.lt("received_at", search.receivedBefore);
    if (search.terms.length) request = request.or(searchClauses(search.terms));

    const { data, error } = await request
      .order("importance", { ascending: false })
      .order("received_at", { ascending: false, nullsFirst: false })
      .limit(limit);

    return throwIfSupabaseError((data ?? []) as EmailMessage[], error);
  }

  async listRecentForContext(
    userId: string,
    limit: number,
  ): Promise<EmailMessage[]> {
    const { data, error } = await this.client
      .from("email_messages")
      .select(publicEmailColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("importance", { ascending: false })
      .order("received_at", { ascending: false, nullsFirst: false })
      .limit(limit);

    return throwIfSupabaseError((data ?? []) as EmailMessage[], error);
  }

  async archiveForConnection(userId: string, connectionId: string) {
    const { error } = await this.client
      .from("email_messages")
      .update({ deleted_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("connection_id", connectionId)
      .is("deleted_at", null);

    throwIfSupabaseError(undefined, error);
  }

  async countForConnection(userId: string, connectionId: string) {
    const { count, error } = await this.client
      .from("email_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("connection_id", connectionId)
      .is("deleted_at", null);

    return throwIfSupabaseError(count ?? 0, error);
  }

  async getMigrationStatus(): Promise<"missing" | "present" | "unknown"> {
    const { error } = await this.client
      .from("email_messages")
      .select("id", { head: true })
      .limit(1);

    if (!error) return "present";
    if (error.code === "PGRST205" || error.code === "42P01") return "missing";

    return "unknown";
  }
}
