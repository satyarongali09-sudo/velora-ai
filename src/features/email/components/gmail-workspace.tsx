"use client";

import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileText,
  Inbox,
  Mail,
  MessageCircleQuestion,
  Paperclip,
  RefreshCw,
  Search,
  Star,
  TimerReset,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useEmailQuery } from "@/features/email/hooks/use-email-query";
import {
  emailAttachments,
  stringArray,
  type EmailListFilter,
  type EmailMessage,
} from "@/features/email/types";
import { useIntegrationsQuery } from "@/features/integrations/hooks/use-integrations-query";
import {
  getGmailEmailAction,
  syncGmailEmailsAction,
} from "@/server/actions/gmail-email-actions";
import { useAppStore } from "@/stores/use-app-store";

const filters: Array<{ label: string; value: EmailListFilter }> = [
  { label: "Inbox", value: "all" },
  { label: "Important", value: "important" },
  { label: "Unread", value: "unread" },
  { label: "Needs reply", value: "needs_reply" },
  { label: "Recent", value: "recent" },
];

function formatMessageDate(value: string | null) {
  if (!value) return "Unknown date";
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function recipientLabel(value: EmailMessage["recipients"]) {
  const recipients = stringArray(value);
  return recipients.length ? recipients.join(", ") : "No recipients available";
}

export function GmailWorkspace({ userId }: { userId: string }) {
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const setActiveModule = useAppStore((state) => state.setActiveModule);
  const setAssistantDraft = useAppStore((state) => state.setAssistantDraft);
  const [filter, setFilter] = useState<EmailListFilter>("all");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [page, setPage] = useState(0);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const integrationsQuery = useIntegrationsQuery(userId);
  const gmailDiagnostics = integrationsQuery.data?.gmailDiagnostics;
  const listQuery = useEmailQuery(userId, {
    filter,
    page,
    pageSize: 25,
    query: submittedQuery,
  });
  const detailQuery = useQuery<EmailMessage, Error>({
    queryKey: ["gmail-email", userId, selectedEmailId],
    queryFn: async () => {
      const result = await getGmailEmailAction({ id: selectedEmailId! });
      if (!result.success) throw new Error(result.message);

      return result.data;
    },
    enabled: Boolean(selectedEmailId),
    staleTime: 30_000,
  });
  const messages = listQuery.data?.messages ?? [];
  const isDemoInbox = listQuery.data?.source === "demo";
  const canSync =
    !gmailDiagnostics ||
    (gmailDiagnostics.connection === "connected" &&
      gmailDiagnostics.migration === "present");
  const emptyState = submittedQuery
    ? {
        action: () => {
          setQuery("");
          setSubmittedQuery("");
        },
        actionLabel: "Clear search",
        copy: "Try a sender, subject, or different phrase.",
        title: "No messages matched that search.",
      }
    : gmailDiagnostics?.connection === "disconnected"
      ? {
          action: () => setActiveModule("integrations"),
          actionLabel: "Open Integrations",
          copy: "Connect Gmail in Integrations to let Velora search your emails.",
          title: "Gmail isn't connected yet.",
        }
      : gmailDiagnostics?.migration === "missing"
        ? {
            action: () => setActiveModule("integrations"),
            actionLabel: "View connection",
            copy: "Gmail message storage is not deployed yet. Apply the Gmail email migration, then sync again.",
            title: "Gmail message storage isn't available yet.",
          }
        : {
            action: () => void sync(),
            actionLabel: "Sync Gmail",
            copy: "Your Gmail is connected, but there are no synced messages yet. Try Sync now.",
            title: "No synced messages yet.",
          };

  useEffect(() => {
    setPage(0);
  }, [filter, submittedQuery]);

  async function sync() {
    setSyncing(true);
    setSyncNotice(null);
    try {
      const result = await syncGmailEmailsAction({ pageSize: 25 });
      if (!result.success) {
        setSyncNotice(result.message);
        return;
      }
      setSyncNotice(
        result.emailCount
          ? `Gmail synced. ${result.emailCount} messages were updated.`
          : "Gmail is up to date.",
      );
      await listQuery.refetch();
    } catch {
      setSyncNotice(
        "Gmail could not sync right now. Your saved inbox is unchanged.",
      );
    } finally {
      setSyncing(false);
    }
  }

  function askAboutEmail(message: EmailMessage, prompt: string) {
    setAssistantDraft(
      `${prompt} Use the Gmail message titled "${message.subject || "(no subject)"}" from ${message.sender || "the sender"}.`,
    );
    setActiveModule("ai");
  }

  return (
    <motion.div
      className="space-y-6 pt-3 sm:pt-5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <p className="section-eyebrow text-primary">Gmail workspace</p>
            {isDemoInbox ? (
              <span className="rounded-md bg-accent px-2 py-1 text-[11px] font-medium text-primary">
                Demo data
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 text-[2rem] font-semibold leading-[1.12] sm:text-[2.5rem]">
            Your inbox, in context
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Browse the messages Velora has securely synced. Gmail stays
            read-only in Velora.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setActiveModule("integrations")}
          >
            Manage connection
          </Button>
          <Button
            type="button"
            disabled={syncing || !canSync}
            onClick={() => void sync()}
          >
            <RefreshCw
              aria-hidden="true"
              className={`mr-2 size-4 ${syncing ? "animate-spin" : ""}`}
            />
            {syncing ? "Syncing" : "Sync now"}
          </Button>
        </div>
      </header>

      {syncNotice ? (
        <div
          role="status"
          className="surface-subtle flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground"
        >
          <span>{syncNotice}</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setSyncNotice(null)}
          >
            Dismiss
          </Button>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[204px_minmax(0,1fr)_minmax(340px,0.82fr)]">
        <aside className="surface-panel h-fit p-2.5" aria-label="Gmail filters">
          <div className="space-y-1">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                className={`flex h-10 w-full items-center gap-3 rounded-md border px-3 text-left text-sm font-medium transition-[border-color,background-color,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${filter === item.value ? "border-primary/10 bg-accent text-accent-foreground" : "border-transparent text-muted-foreground hover:bg-secondary/70 hover:text-foreground"}`}
              >
                {item.value === "important" ? (
                  <Star aria-hidden="true" className="size-4" />
                ) : item.value === "unread" ? (
                  <Mail aria-hidden="true" className="size-4" />
                ) : item.value === "needs_reply" ? (
                  <MessageCircleQuestion aria-hidden="true" className="size-4" />
                ) : item.value === "recent" ? (
                  <TimerReset aria-hidden="true" className="size-4" />
                ) : (
                  <Inbox aria-hidden="true" className="size-4" />
                )}
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-5 border-t border-border px-3 pt-4 text-xs leading-5 text-muted-foreground">
            Read state and labels reflect the most recent Gmail sync.
          </p>
        </aside>

        <section className="min-w-0" aria-label="Synced Gmail messages">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSubmittedQuery(query.trim());
            }}
          >
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search synced Gmail messages</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={240}
                placeholder="Search: from GITAM, unread, or last week"
                className="h-11 w-full rounded-md border border-input bg-card py-2 pl-10 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <div className="surface-panel mt-4 overflow-hidden">
            {listQuery.isLoading ? <EmailListSkeleton /> : null}
            {listQuery.isError ? (
              <EmailListState
                title={
                  listQuery.error.name === "GMAIL_MESSAGE_STORAGE_MISSING"
                    ? "Gmail message storage isn't available yet."
                    : "Gmail messages could not be loaded."
                }
                copy={listQuery.error.message}
                action={() => void listQuery.refetch()}
                actionLabel="Try again"
              />
            ) : null}
            {!listQuery.isLoading && !listQuery.isError && !messages.length ? (
              <EmailListState {...emptyState} />
            ) : null}
            {messages.map((message) => (
              <button
                key={message.id}
                type="button"
                onClick={() => setSelectedEmailId(message.id)}
                className={`group flex w-full items-start gap-3 border-b border-border/80 px-4 py-4 text-left transition-[background-color,box-shadow] last:border-b-0 hover:bg-secondary/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${selectedEmailId === message.id ? "bg-accent/70 shadow-[inset_3px_0_0_hsl(var(--primary))]" : message.status === "unread" ? "bg-card" : "bg-card/60"}`}
              >
                <span
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${message.status === "unread" ? "bg-primary" : "bg-transparent"}`}
                  aria-label={message.status === "unread" ? "Unread" : "Read"}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className={`truncate text-sm ${message.status === "unread" ? "font-semibold" : "font-medium text-muted-foreground"}`}>
                      {message.sender || "Unknown sender"}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatMessageDate(message.received_at)}
                    </span>
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    {message.importance === "high" ? (
                      <Star
                        aria-label="Important"
                        className="size-3.5 shrink-0 fill-primary text-primary"
                      />
                    ) : null}
                    <span className={`truncate text-sm ${message.status === "unread" ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                      {message.subject || "(No subject)"}
                    </span>
                    {emailAttachments(message.attachments).length ? (
                      <Paperclip
                        aria-label="Has attachments"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                    ) : null}
                  </span>
                  <span className="mt-1 block truncate text-sm text-muted-foreground">
                    {message.snippet || "No preview available"}
                  </span>
                </span>
              </button>
            ))}
          </div>

          {listQuery.data ? (
            <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>
                {listQuery.data.totalCount} message
                {listQuery.data.totalCount === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={page === 0 || listQuery.isFetching}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={!listQuery.data.hasNextPage || listQuery.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </section>

        <AnimatePresence mode="wait">
          {selectedEmailId ? (
            <EmailDetail
              key={selectedEmailId}
              message={detailQuery.data}
              loading={detailQuery.isLoading}
              error={detailQuery.isError}
              onBack={() => setSelectedEmailId(null)}
              onRetry={() => void detailQuery.refetch()}
              onAsk={(message, prompt) => askAboutEmail(message, prompt)}
            />
          ) : (
            <EmailDetailEmpty />
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function EmailDetail({
  error,
  loading,
  message,
  onBack,
  onAsk,
  onRetry,
}: {
  error: boolean;
  loading: boolean;
  message: EmailMessage | undefined;
  onBack: () => void;
  onAsk: (message: EmailMessage, prompt: string) => void;
  onRetry: () => void;
}) {
  if (loading)
    return (
      <div
        className="surface-panel velora-skeleton min-h-80"
        role="status"
        aria-label="Loading email"
      />
    );
  if (error || !message)
    return (
      <div className="surface-panel p-6">
        <EmailListState
          title="This email could not be opened."
          copy="It may have been removed during a new sync."
          action={onRetry}
          actionLabel="Try again"
        />
        <Button type="button" className="mt-3" variant="ghost" onClick={onBack}>
          Back to inbox
        </Button>
      </div>
    );
  const attachments = emailAttachments(message.attachments);
  const labels = stringArray(message.labels).slice(0, 5);
  return (
    <motion.article
      className="surface-panel min-w-0 p-5 shadow-velora-glow sm:p-6"
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.18 }}
      aria-label="Email detail"
    >
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="-ml-2"
        onClick={onBack}
      >
        <ArrowLeft aria-hidden="true" className="mr-1.5 size-4" />
        Inbox
      </Button>
      <div className="mt-5 border-b border-border pb-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-semibold leading-7">
            {message.subject || "(No subject)"}
          </h2>
          {message.importance === "high" ? (
            <Star
              aria-label="Important email"
              className="size-4 shrink-0 fill-primary text-primary"
            />
          ) : null}
        </div>
        <p className="mt-4 text-sm font-medium">
          {message.sender || "Unknown sender"}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          To {recipientLabel(message.recipients)}
        </p>
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarClock aria-hidden="true" className="size-3.5" />
          {formatMessageDate(message.received_at)}
        </p>
        {labels.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {labels.map((label) => (
              <span
                key={label}
                className="rounded-md bg-secondary px-2 py-1 text-xs text-muted-foreground"
              >
                {label.replace(/^CATEGORY_/, "")}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <p className="whitespace-pre-wrap break-words py-6 text-[15px] leading-7 text-foreground">
        {message.body_text ||
          message.snippet ||
          "No readable message content was made available by Gmail."}
      </p>
      <div className="border-t border-border pt-4">
        <p className="text-xs font-medium uppercase text-muted-foreground">
          Ask Velora about this email
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {["Summarize this", "Do I need to reply?", "Create a task from this"].map(
            (prompt) => (
              <Button
                key={prompt}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onAsk(message, prompt)}
              >
                {prompt}
              </Button>
            ),
          )}
        </div>
      </div>
      {attachments.length ? (
        <div className="border-t border-border pt-4">
          <p className="text-xs font-medium uppercase text-muted-foreground">
            Attachments
          </p>
          <ul className="mt-3 space-y-2">
            {attachments.map((attachment) => (
              <li
                key={`${attachment.filename}-${attachment.mimeType}`}
                className="flex items-center gap-2 text-sm"
              >
                <FileText
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                {attachment.filename}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </motion.article>
  );
}

function EmailDetailEmpty() {
  return (
    <aside className="surface-subtle hidden min-h-80 place-items-center p-8 text-center xl:grid">
      <div>
        <Mail aria-hidden="true" className="mx-auto size-5 text-primary" />
        <p className="mt-3 text-sm font-medium">Choose a message</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Open a synced email to read its available content.
        </p>
      </div>
    </aside>
  );
}

function EmailListState({
  action,
  actionLabel,
  copy,
  title,
}: {
  action: () => void;
  actionLabel: string;
  copy: string;
  title: string;
}) {
  return (
    <div className="p-8 text-center">
      <Inbox aria-hidden="true" className="mx-auto size-5 text-primary" />
      <p className="mt-3 text-sm font-medium">{title}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy}</p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-3"
        onClick={action}
      >
        {actionLabel}
        <ArrowRight aria-hidden="true" className="ml-1.5 size-3.5" />
      </Button>
    </div>
  );
}

function EmailListSkeleton() {
  return (
    <div
      className="divide-y divide-border"
      role="status"
      aria-label="Loading Gmail messages"
    >
      {[0, 1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="velora-skeleton h-24 border-b border-border/60 last:border-0"
        />
      ))}
    </div>
  );
}
