"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { VeloraMark } from "@/components/velora/velora-logo";
import type { ActionProposal } from "@/features/action-proposals/schemas";
import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import type { AskVeloraResponse } from "@/features/ai/types";
import {
  approveActionProposalAction,
  cancelActionProposalAction,
  listActionProposalsAction,
} from "@/server/actions/action-proposal-actions";
import {
  askVeloraAction,
  getAskVeloraConfigurationAction,
  type AskVeloraActionErrorCode,
} from "@/server/actions/ask-velora-actions";
import { useAppStore } from "@/stores/use-app-store";

const suggestedQuestions = [
  "What should I focus on today?",
  "Should I go out tomorrow?",
  "What tasks are overdue?",
];

const sourceLabels: Record<
  AskVeloraResponse["sources"][number]["source"],
  string
> = {
  task: "Tasks",
  project: "Projects",
  calendar: "Calendar",
  focus: "Focus",
  habit: "Habits",
  finance: "Finance",
  health: "Health",
  knowledge: "Notes",
  memory: "Memories",
  weather: "Weather",
  preference: "Preferences",
  integration: "Integrations",
  subscription: "Subscriptions",
  email: "Gmail",
};

function sourceCountLabel(
  source: AskVeloraResponse["sources"][number]["source"],
  itemCount: number,
) {
  const itemLabel =
    source === "email"
      ? itemCount === 1
        ? "email"
        : "emails"
      : itemCount === 1
        ? "item"
        : "items";

  return `${sourceLabels[source]} - ${itemCount} ${itemLabel}`;
}

type AskVeloraSurfaceProps = {
  variant?: "modal" | "panel" | "workspace";
};

type AskVeloraUiState =
  | "ANSWER"
  | "AI_UNAVAILABLE"
  | "AUTH_REQUIRED"
  | "ERROR"
  | "GMAIL_UNAVAILABLE"
  | "IDLE"
  | "LOADING"
  | "NO_DATA";

function createActionError(code: AskVeloraActionErrorCode, message: string) {
  const error = new Error(message);
  error.name = code;
  return error;
}

function errorState(error: Error | null): AskVeloraUiState {
  if (!error) return "IDLE";
  if (error.name === "AUTH_REQUIRED") return "AUTH_REQUIRED";
  if (error.name === "AI_UNAVAILABLE") return "AI_UNAVAILABLE";
  return "ERROR";
}

export function AskVeloraSurface({
  variant = "workspace",
}: AskVeloraSurfaceProps) {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState<AskVeloraResponse | null>(null);
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const assistantDraft = useAppStore((state) => state.assistantDraft);
  const setAssistantDraft = useAppStore((state) => state.setAssistantDraft);
  const queryClient = useQueryClient();

  useEffect(() => {
    setCurrentTime(Date.now());
  }, []);

  useEffect(() => {
    if (!assistantDraft) return;
    setMessage(assistantDraft);
    setAssistantDraft("");
  }, [assistantDraft, setAssistantDraft]);
  const askVelora = useMutation({
    mutationFn: async (input: { message: string }) => {
      const result = await askVeloraAction(input);
      if (!result.success) throw createActionError(result.code, result.message);

      return result.data;
    },
    onSuccess: (nextResponse) => {
      setResponse(nextResponse);
      if (nextResponse.type === "action_proposal") {
        void queryClient.invalidateQueries({ queryKey: ["action-proposals"] });
      }
    },
  });
  const configuration = useQuery({
    queryKey: ["ask-velora-configuration"],
    queryFn: getAskVeloraConfigurationAction,
    staleTime: Infinity,
  });
  const proposals = useQuery({
    queryKey: ["action-proposals"],
    queryFn: listActionProposalsAction,
    staleTime: 15_000,
  });
  const approveProposal = useMutation({
    mutationFn: approveActionProposalAction,
    onSuccess: (proposal) => {
      updateProposalResponse(proposal);
      void queryClient.invalidateQueries({ queryKey: ["action-proposals"] });
    },
  });
  const cancelProposal = useMutation({
    mutationFn: cancelActionProposalAction,
    onSuccess: (proposal) => {
      updateProposalResponse(proposal);
      void queryClient.invalidateQueries({ queryKey: ["action-proposals"] });
    },
  });
  const error = askVelora.error as Error | null;
  const proposalError = (approveProposal.error ??
    cancelProposal.error) as Error | null;
  const compact = variant !== "workspace";
  const configurationPending =
    configuration.isLoading || configuration.data === undefined;
  const assistantState: AskVeloraUiState = askVelora.isPending
    ? "LOADING"
    : error
      ? errorState(error)
      : response
        ? response.state
        : configuration.data?.configured === false
          ? "AI_UNAVAILABLE"
          : "IDLE";

  function updateProposalResponse(proposal: ActionProposal) {
    setResponse((current) =>
      current?.type === "action_proposal" && current.proposal.id === proposal.id
        ? { ...current, proposal }
        : current,
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedMessage = message.trim();
    if (
      !trimmedMessage ||
      askVelora.isPending ||
      configurationPending ||
      !configuration.data?.configured
    )
      return;

    askVelora.mutate({ message: trimmedMessage });
  }

  function reset() {
    askVelora.reset();
    setMessage("");
    setResponse(null);
  }

  const content = (
    <div data-state={assistantState.toLowerCase()}>
      {compact ? null : (
        <div className="pt-3 sm:pt-5">
          <p className="section-eyebrow text-primary">Ask Velora</p>
          <h1 className="mt-2 text-[2rem] font-semibold leading-[1.12] text-foreground sm:text-[2.5rem]">
            What can I help you think through?
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
            Ask about your day or prepare an action. You always review changes
            before they happen.
          </p>
        </div>
      )}

      <form className={compact ? "mt-4" : "mt-7"} onSubmit={submit}>
        {configuration.data && !configuration.data.configured ? (
          <div
            role="status"
            className="mb-4 rounded-lg border border-border bg-secondary/55 p-4 text-sm text-muted-foreground"
          >
            Ask Velora is not configured in this environment yet. Add
            `GEMINI_API_KEY` on the server to enable personal answers. Your data
            and connected services remain unchanged.
          </div>
        ) : null}
        {configuration.data?.mode === "local" ? (
          <div
            role="status"
            className="mb-4 rounded-lg border border-primary/15 bg-accent/45 px-4 py-3 text-sm text-muted-foreground"
          >
            Using local assistant mode. Answers are generated from the context
            available in this preview.
          </div>
        ) : null}
        {configurationPending ? (
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            Checking assistant availability.
          </p>
        ) : null}
        <label>
          <span className="sr-only">Ask Velora a question</span>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={compact ? 3 : 4}
            maxLength={1000}
            disabled={configuration.data?.configured === false}
            placeholder={
              configuration.data?.configured === false
                ? "Ask Velora is not configured"
                : "What should I focus on today?"
            }
            className="min-h-28 w-full resize-y rounded-lg border border-input bg-card px-4 py-3.5 text-[15px] leading-7 shadow-inner outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-primary/30 focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.slice(0, compact ? 2 : 3).map((question) => (
              <button
                key={question}
                type="button"
                disabled={
                  askVelora.isPending ||
                  configurationPending ||
                  configuration.data?.configured === false
                }
                onClick={() => setMessage(question)}
                className="rounded-lg border border-border/70 bg-card px-3 py-2 text-xs font-medium text-muted-foreground shadow-sm transition-[border-color,background-color,color] hover:border-primary/20 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
              >
                {question}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {(message || response) && !askVelora.isPending ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className=""
                onClick={reset}
              >
                New question
              </Button>
            ) : null}
            <Button
              type="submit"
              className=""
              disabled={
                !message.trim() ||
                askVelora.isPending ||
                configurationPending ||
                configuration.data?.configured === false
              }
            >
              {askVelora.isPending ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="mr-2 size-4 animate-spin"
                />
              ) : (
                <Send aria-hidden="true" className="mr-2 size-4" />
              )}
              Ask
            </Button>
          </div>
        </div>
      </form>

      <AnimatePresence initial={false}>
        {askVelora.isPending ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="surface-subtle mt-5 p-5"
            role="status"
          >
            <div className="flex items-center gap-3 text-sm font-semibold text-foreground">
              <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <VeloraMark className="size-4" />
              </span>
              Velora is preparing your answer.
            </div>
            <div className="mt-5 space-y-2.5" aria-hidden="true">
              <div className="velora-skeleton h-3.5 w-4/5 rounded" />
              <div className="velora-skeleton h-3.5 w-full rounded" />
              <div className="velora-skeleton h-3.5 w-2/3 rounded" />
            </div>
          </motion.div>
        ) : null}

        {error ? (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="alert"
            className="mt-5 rounded-lg border border-destructive/20 bg-destructive/5 p-5 text-sm text-destructive"
          >
            <div className="flex gap-3">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div>
                <p>{error.message}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="mt-3"
                  onClick={() => askVelora.mutate({ message: message.trim() })}
                  disabled={!message.trim()}
                >
                  <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
                  Try again
                </Button>
              </div>
            </div>
          </motion.div>
        ) : null}

        {response && !askVelora.isPending ? (
          <motion.div
            key="response"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 space-y-3"
          >
            <section
              className="surface-panel p-5 text-foreground sm:p-6"
              aria-live="polite"
              aria-label="Velora answer"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-primary">
                <span className="grid size-7 place-items-center rounded-lg bg-accent">
                  <VeloraMark className="size-4" />
                </span>
                Velora
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-foreground">
                {response.answer}
              </p>
              {assistantState === "NO_DATA" ? (
                <p className="mt-4 text-xs font-medium text-muted-foreground">
                  No matching connected data was found.
                </p>
              ) : null}
              {assistantState === "GMAIL_UNAVAILABLE" ? (
                <p className="mt-4 text-xs font-medium text-muted-foreground">
                  Gmail context is unavailable until it is connected and synced.
                </p>
              ) : null}
              {response.sources.length ? (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  {response.sources.map(({ itemCount, source }) => (
                    <span
                      key={source}
                      className="rounded-md bg-secondary px-2.5 py-1.5 text-xs font-medium text-muted-foreground"
                    >
                      {sourceCountLabel(source, itemCount)}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>
            {response.type === "action_proposal" ? (
              <ActionProposalCard
                proposal={response.proposal}
                currentTime={currentTime}
                error={proposalError}
                isApproving={approveProposal.isPending}
                isCancelling={cancelProposal.isPending}
                onApprove={() =>
                  approveProposal.mutate({ id: response.proposal.id })
                }
                onCancel={() =>
                  cancelProposal.mutate({ id: response.proposal.id })
                }
              />
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {!compact ? (
        <ProposalHistory
          proposals={proposals.data ?? []}
          currentTime={currentTime}
          isLoading={proposals.isLoading}
          error={proposals.error as Error | null}
        />
      ) : null}
    </div>
  );

  if (variant === "workspace") {
    return (
      <motion.div
        className="space-y-6"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <DashboardCard className="border-0 bg-transparent p-0 shadow-none">
          {content}
        </DashboardCard>
      </motion.div>
    );
  }

  return <div>{content}</div>;
}

const actionLabels: Record<ActionProposal["actionType"], string> = {
  create_task: "Create task",
  create_calendar_event: "Create calendar event",
  create_note: "Create note",
  create_memory: "Create memory",
};

const approvalLabels: Record<ActionProposal["actionType"], string> = {
  create_task: "Create this task",
  create_calendar_event: "Add to calendar",
  create_note: "Save this note",
  create_memory: "Save this memory",
};

const statusLabels: Record<ActionProposal["status"], string> = {
  pending: "Pending approval",
  approved: "Approved",
  executed: "Created",
  cancelled: "Cancelled",
  failed: "Could not complete",
};

function isExpired(proposal: ActionProposal, currentTime: number | null) {
  return (
    currentTime !== null &&
    proposal.status === "pending" &&
    Date.parse(proposal.expiresAt) <= currentTime
  );
}

function proposalDetail(proposal: ActionProposal) {
  switch (proposal.actionType) {
    case "create_task":
      return proposal.payload.dueAt
        ? `Due ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(proposal.payload.dueAt))}`
        : "No due date";
    case "create_calendar_event":
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: proposal.payload.isAllDay ? undefined : "short",
      }).format(new Date(proposal.payload.startsAt));
    case "create_note":
      return proposal.payload.content || "Empty note";
    case "create_memory":
      return proposal.payload.details || "Personal memory";
  }
}

function proposalTitle(proposal: ActionProposal) {
  switch (proposal.actionType) {
    case "create_task":
    case "create_calendar_event":
    case "create_note":
      return proposal.payload.title;
    case "create_memory":
      return proposal.payload.summary;
  }
}

function ActionProposalCard({
  proposal,
  currentTime,
  error,
  isApproving,
  isCancelling,
  onApprove,
  onCancel,
}: {
  proposal: ActionProposal;
  currentTime: number | null;
  error: Error | null;
  isApproving: boolean;
  isCancelling: boolean;
  onApprove: () => void;
  onCancel: () => void;
}) {
  const expired = isExpired(proposal, currentTime);
  const isPending = proposal.status === "pending" && !expired;
  const isWorking = isApproving || isCancelling;

  return (
    <section
      className="rounded-lg border border-primary/20 bg-accent/35 p-5"
      aria-label="Action proposal"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-primary">Action proposed</p>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            {actionLabels[proposal.actionType]}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
          {proposal.status === "executed" ? (
            <CheckCircle2
              aria-hidden="true"
              className="size-3.5 text-emerald-600"
            />
          ) : (
            <Clock3 aria-hidden="true" className="size-3.5" />
          )}
          {expired ? "Expired" : statusLabels[proposal.status]}
        </span>
      </div>

      <p className="mt-5 text-base font-semibold text-foreground">
        {proposalTitle(proposal)}
      </p>
      <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
        {proposalDetail(proposal)}
      </p>
      <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        {proposal.summary}
      </p>

      {error ? (
        <p role="alert" className="mt-4 text-sm font-medium text-destructive">
          {error.message}
        </p>
      ) : null}

      {isPending ? (
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className=""
            disabled={isWorking}
            onClick={onCancel}
          >
            {isCancelling ? (
              <LoaderCircle
                aria-hidden="true"
                className="mr-1.5 size-3.5 animate-spin"
              />
            ) : (
              <X aria-hidden="true" className="mr-1.5 size-3.5" />
            )}
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className=""
            disabled={isWorking}
            onClick={onApprove}
          >
            {isApproving ? (
              <LoaderCircle
                aria-hidden="true"
                className="mr-1.5 size-3.5 animate-spin"
              />
            ) : (
              <Check aria-hidden="true" className="mr-1.5 size-3.5" />
            )}
            {approvalLabels[proposal.actionType]}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function ProposalHistory({
  proposals,
  currentTime,
  isLoading,
  error,
}: {
  proposals: ActionProposal[];
  currentTime: number | null;
  isLoading: boolean;
  error: Error | null;
}) {
  return (
    <section
      className="mt-8 border-t border-border pt-6"
      aria-label="Action proposal history"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            Proposal history
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">
            Your recent requests
          </h2>
        </div>
        <span className="rounded-md bg-secondary px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
          {proposals.length}
        </span>
      </div>

      {isLoading ? (
        <div
          role="status"
          className="mt-4 rounded-lg bg-secondary p-4 text-sm text-muted-foreground"
        >
          Loading proposal history.
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-lg bg-destructive/5 p-4 text-sm text-destructive"
        >
          Proposal history is unavailable right now.
        </div>
      ) : null}
      {!isLoading && !error && !proposals.length ? (
        <div className="mt-4 rounded-lg bg-secondary p-4 text-sm leading-6 text-muted-foreground">
          When you ask Velora to create something, it will appear here for your
          review.
        </div>
      ) : null}
      {!isLoading && !error && proposals.length ? (
        <div className="mt-4 space-y-2">
          {proposals.slice(0, 4).map((proposal) => (
            <div
              key={proposal.id}
              className="flex items-center justify-between gap-4 rounded-[20px] bg-velora-linen px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-foreground">
                  {proposalTitle(proposal)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {actionLabels[proposal.actionType]}
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                {isExpired(proposal, currentTime)
                  ? "Expired"
                  : statusLabels[proposal.status]}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
