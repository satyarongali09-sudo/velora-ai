"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Brain,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  getMemoryQueryKey,
  useMemoryQuery,
} from "@/features/memory/hooks/use-memory-query";
import type {
  CreateMemoryInput,
  UpdateMemoryInput,
} from "@/features/memory/schemas";
import type {
  Memory,
  MemoryData,
  MemorySummary,
} from "@/features/memory/types";
import {
  createMemoryAction,
  deleteMemoryAction,
  restoreMemoryAction,
  updateMemoryAction,
} from "@/server/actions/memory-actions";

type MemoryFormValues = {
  details: string;
  importance: number;
  occurredAt: string;
  sourceReference: string;
  summary: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(value));
}

function toDateTimeLocal(value: string | null) {
  if (!value) return "";

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function sortMemories(memories: Memory[]) {
  return [...memories].sort((left, right) => {
    if (left.importance !== right.importance) {
      return right.importance - left.importance;
    }

    return (
      new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
    );
  });
}

function createSummary(memories: Memory[]): MemorySummary {
  return {
    latestMemory: memories.reduce<Memory | null>((latest, memory) => {
      if (!latest) return memory;

      return new Date(memory.updated_at).getTime() >
        new Date(latest.updated_at).getTime()
        ? memory
        : latest;
    }, null),
    memoryCount: memories.length,
  };
}

function updateMemoryData(data: MemoryData | undefined, memories: Memory[]) {
  if (!data) return data;

  const sortedMemories = sortMemories(memories);
  return { memories: sortedMemories, summary: createSummary(sortedMemories) };
}

function createOptimisticMemory(id: string, input: CreateMemoryInput): Memory {
  const now = new Date().toISOString();

  return {
    id,
    user_id: "",
    summary: input.summary,
    details: input.details ?? null,
    origin: "user",
    source_reference: input.sourceReference ?? null,
    occurred_at: input.occurredAt ?? null,
    importance: input.importance,
    metadata: {},
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

function applyMemoryUpdate(memory: Memory, input: UpdateMemoryInput): Memory {
  return {
    ...memory,
    summary: input.summary ?? memory.summary,
    details: input.details === undefined ? memory.details : input.details,
    source_reference:
      input.sourceReference === undefined
        ? memory.source_reference
        : input.sourceReference,
    occurred_at:
      input.occurredAt === undefined ? memory.occurred_at : input.occurredAt,
    importance: input.importance ?? memory.importance,
    updated_at: new Date().toISOString(),
  };
}

function matchesSearch(memory: Memory, query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return true;

  return [memory.summary, memory.details, memory.source_reference]
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .toLocaleLowerCase()
    .includes(normalizedQuery);
}

function toMemoryInput(values: MemoryFormValues): CreateMemoryInput {
  const occurredAt = values.occurredAt
    ? new Date(values.occurredAt).toISOString()
    : null;

  return {
    summary: values.summary,
    details: values.details || null,
    sourceReference: values.sourceReference || null,
    occurredAt,
    importance: values.importance,
  };
}

type MemorySurfaceProps = {
  userId: string;
};

export function MemorySurface({ userId }: MemorySurfaceProps) {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recentlyDeleted, setRecentlyDeleted] = useState<Memory | null>(null);
  const memoryQueryKey = getMemoryQueryKey(userId, searchQuery);
  const memoryQuery = useMemoryQuery(userId, searchQuery);
  const data = memoryQuery.data;

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [searchInput]);

  function setMemoryData(
    updater: (current: MemoryData | undefined) => MemoryData | undefined,
  ) {
    queryClient.setQueryData<MemoryData>(memoryQueryKey, updater);
  }

  function invalidateMemories() {
    void queryClient.invalidateQueries({ queryKey: ["memory", userId] });
  }

  const createMemory = useMutation({
    mutationFn: ({ memory }: { memory: CreateMemoryInput }) =>
      createMemoryAction(memory),
    onMutate: async ({ memory }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: memoryQueryKey });
      const previous = queryClient.getQueryData<MemoryData>(memoryQueryKey);
      const optimistic = createOptimisticMemory(
        `optimistic-${crypto.randomUUID()}`,
        memory,
      );

      if (matchesSearch(optimistic, searchQuery)) {
        setMemoryData((current) =>
          updateMemoryData(current, [optimistic, ...(current?.memories ?? [])]),
        );
      }

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(memoryQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (memory) => {
      setMemoryData((current) => {
        const withoutOptimistic = (current?.memories ?? []).filter(
          (item) => !item.id.startsWith("optimistic-"),
        );

        return matchesSearch(memory, searchQuery)
          ? updateMemoryData(current, [memory, ...withoutOptimistic])
          : updateMemoryData(current, withoutOptimistic);
      });
      setComposerOpen(false);
    },
    onSettled: invalidateMemories,
  });

  const updateMemory = useMutation({
    mutationFn: updateMemoryAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: memoryQueryKey });
      const previous = queryClient.getQueryData<MemoryData>(memoryQueryKey);
      setMemoryData((current) => {
        const memories = (current?.memories ?? [])
          .map((memory) =>
            memory.id === input.id ? applyMemoryUpdate(memory, input) : memory,
          )
          .filter((memory) => matchesSearch(memory, searchQuery));

        return updateMemoryData(current, memories);
      });
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(memoryQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (memory) => {
      setMemoryData((current) => {
        const remaining = (current?.memories ?? []).filter(
          (item) => item.id !== memory.id,
        );

        return matchesSearch(memory, searchQuery)
          ? updateMemoryData(current, [memory, ...remaining])
          : updateMemoryData(current, remaining);
      });
    },
    onSettled: invalidateMemories,
  });

  const deleteMemory = useMutation({
    mutationFn: deleteMemoryAction,
    onMutate: async ({ id }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: memoryQueryKey });
      const previous = queryClient.getQueryData<MemoryData>(memoryQueryKey);
      setMemoryData((current) =>
        updateMemoryData(
          current,
          (current?.memories ?? []).filter((memory) => memory.id !== id),
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(memoryQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (_result, { id }, context) => {
      setRecentlyDeleted(
        context?.previous?.memories.find((memory) => memory.id === id) ?? null,
      );
    },
    onSettled: invalidateMemories,
  });

  const restoreMemory = useMutation({
    mutationFn: restoreMemoryAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (memory) => {
      setMemoryData((current) => {
        if (!matchesSearch(memory, searchQuery)) return current;

        return updateMemoryData(current, [
          memory,
          ...(current?.memories ?? []).filter((item) => item.id !== memory.id),
        ]);
      });
      setRecentlyDeleted(null);
    },
    onSettled: invalidateMemories,
  });

  const isMutating =
    createMemory.isPending ||
    updateMemory.isPending ||
    deleteMemory.isPending ||
    restoreMemory.isPending;
  const visibleError =
    actionError ?? (memoryQuery.error as Error | null)?.message;

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <section className="pt-3 sm:pt-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Memories</p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground sm:text-4xl">
              Remember what makes life yours.
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Personal context you chose to keep. Nothing is captured
              automatically.
            </p>
          </div>
          <Button
            type="button"
            className="shrink-0 gap-2 px-5"
            onClick={() => setComposerOpen(true)}
          >
            <Plus aria-hidden="true" className="size-4" />
            Save memory
          </Button>
        </div>

        <div className="relative mt-6 max-w-xl">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <label>
            <span className="sr-only">Search your memories</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search memories"
              className="h-11 w-full rounded-lg border border-input bg-card py-2 pl-11 pr-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        <AnimatePresence initial={false}>
          {composerOpen ? (
            <MemoryComposer
              key="composer"
              pending={createMemory.isPending}
              onCancel={() => setComposerOpen(false)}
              onSubmit={(memory) => createMemory.mutate({ memory })}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {recentlyDeleted ? (
            <RecoveryNotice
              key="recovery"
              pending={restoreMemory.isPending}
              onRestore={() => restoreMemory.mutate({ id: recentlyDeleted.id })}
            />
          ) : null}
        </AnimatePresence>
      </section>

      {visibleError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 px-5 py-4 text-sm text-destructive"
        >
          <span>{visibleError}</span>
          {memoryQuery.isError ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={() => void memoryQuery.refetch()}
            >
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}

      {memoryQuery.isLoading ? (
        <MemorySkeleton />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
          <section aria-label="Your memories">
            {data?.memories.length ? (
              <ul className="space-y-3">
                <AnimatePresence initial={false}>
                  {data.memories.map((memory) => (
                    <MemoryCard
                      key={memory.id}
                      memory={memory}
                      pending={isMutating}
                      onArchive={() => deleteMemory.mutate({ id: memory.id })}
                      onUpdate={(input) => updateMemory.mutate(input)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            ) : (
              <EmptyMemoriesState
                searching={Boolean(searchQuery)}
                onCreate={() => setComposerOpen(true)}
              />
            )}
          </section>
          <MemorySummaryPanel
            summary={data?.summary ?? { memoryCount: 0, latestMemory: null }}
            searching={Boolean(searchQuery)}
          />
        </div>
      )}
    </motion.div>
  );
}

function MemoryComposer({
  onCancel,
  onSubmit,
  pending,
}: {
  onCancel: () => void;
  onSubmit: (input: CreateMemoryInput) => void;
  pending: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden"
    >
      <MemoryForm
        className="mt-6"
        submitLabel="Save memory"
        pending={pending}
        onCancel={onCancel}
        onSubmit={onSubmit}
      />
    </motion.div>
  );
}

function MemoryCard({
  memory,
  onArchive,
  onUpdate,
  pending,
}: {
  memory: Memory;
  onArchive: () => void;
  onUpdate: (input: UpdateMemoryInput) => void;
  pending: boolean;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-lg border border-border bg-card p-5 shadow-velora-soft"
    >
      {editing ? (
        <MemoryForm
          initialMemory={memory}
          submitLabel="Save changes"
          pending={pending}
          onCancel={() => setEditing(false)}
          onSubmit={(input) => {
            onUpdate({ ...input, id: memory.id });
            setEditing(false);
          }}
        />
      ) : (
        <div className="flex gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
            <Brain aria-hidden="true" className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-semibold text-foreground">
                {memory.summary}
              </p>
              <span className="rounded-md bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
                Importance {memory.importance}
              </span>
            </div>
            {memory.details ? (
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {memory.details}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>Updated {formatDate(memory.updated_at)}</span>
              {memory.occurred_at ? (
                <span>Relevant from {formatDate(memory.occurred_at)}</span>
              ) : null}
              {memory.source_reference ? (
                <span>{memory.source_reference}</span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 gap-1 self-start">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              className="size-8 rounded-full"
              onClick={() => setEditing(true)}
              aria-label={`Edit memory: ${memory.summary}`}
            >
              <Pencil aria-hidden="true" className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              className="size-8 rounded-full text-destructive hover:text-destructive"
              onClick={onArchive}
              aria-label={`Archive memory: ${memory.summary}`}
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </motion.li>
  );
}

function MemoryForm({
  className,
  initialMemory,
  onCancel,
  onSubmit,
  pending,
  submitLabel,
}: {
  className?: string;
  initialMemory?: Memory;
  onCancel: () => void;
  onSubmit: (input: CreateMemoryInput) => void;
  pending: boolean;
  submitLabel: string;
}) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const importance = Number(formData.get("importance"));

    onSubmit(
      toMemoryInput({
        summary: String(formData.get("summary") ?? "").trim(),
        details: String(formData.get("details") ?? "").trim(),
        sourceReference: String(formData.get("sourceReference") ?? "").trim(),
        occurredAt: String(formData.get("occurredAt") ?? ""),
        importance,
      }),
    );
  }

  return (
    <form
      className={`rounded-lg border border-border bg-secondary/45 p-5 ${className ?? ""}`}
      onSubmit={handleSubmit}
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-bold text-foreground">
          {initialMemory ? "Edit memory" : "Save a memory"}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 rounded-full"
          onClick={onCancel}
          disabled={pending}
          aria-label="Close memory form"
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>

      <label className="mt-5 block">
        <span className="text-sm font-semibold text-foreground">Memory</span>
        <textarea
          name="summary"
          required
          maxLength={1000}
          rows={2}
          defaultValue={initialMemory?.summary ?? ""}
          placeholder="Something you want Velora to remember"
          className="mt-2 w-full resize-y rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <label className="mt-4 block">
        <span className="text-sm font-semibold text-foreground">
          Detail{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <textarea
          name="details"
          maxLength={10000}
          rows={3}
          defaultValue={initialMemory?.details ?? ""}
          placeholder="Add context in your own words"
          className="mt-2 w-full resize-y rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="text-sm font-semibold text-foreground">
            Importance
          </span>
          <select
            name="importance"
            defaultValue={initialMemory?.importance ?? 3}
            className="mt-2 h-11 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm font-semibold text-foreground">
            Relevant from{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </span>
          <input
            name="occurredAt"
            type="datetime-local"
            defaultValue={toDateTimeLocal(initialMemory?.occurred_at ?? null)}
            className="mt-2 h-11 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      <label className="mt-4 block">
        <span className="text-sm font-semibold text-foreground">
          Source or context{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <input
          name="sourceReference"
          maxLength={500}
          defaultValue={initialMemory?.source_reference ?? ""}
          placeholder="For example: personal preference"
          className="mt-2 h-11 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button
          type="button"
          variant="ghost"
          className="rounded-full"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" className="rounded-full" disabled={pending}>
          {pending ? (
            <LoaderCircle className="mr-2 size-4 animate-spin" />
          ) : null}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function MemorySummaryPanel({
  summary,
  searching,
}: {
  summary: MemorySummary;
  searching: boolean;
}) {
  return (
    <aside className="surface-subtle p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {searching ? "Results" : "Memory"}
      </p>
      <p className="mt-3 text-3xl font-semibold text-foreground">
        {summary.memoryCount}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {summary.memoryCount === 1 ? "memory" : "memories"}
      </p>

      {summary.latestMemory ? (
        <div className="mt-6 border-t border-black/[0.06] pt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Most recently updated
          </p>
          <p className="mt-3 line-clamp-3 text-base font-semibold leading-7 text-foreground">
            {summary.latestMemory.summary}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            {formatDate(summary.latestMemory.updated_at)}
          </p>
        </div>
      ) : (
        <p className="mt-6 rounded-lg bg-card px-4 py-5 text-sm leading-6 text-muted-foreground">
          Save something you want Velora to remember.
        </p>
      )}
    </aside>
  );
}

function EmptyMemoriesState({
  searching,
  onCreate,
}: {
  searching: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-secondary/35 px-5 py-8 text-center">
      <Brain
        aria-hidden="true"
        className="mx-auto size-5 text-muted-foreground"
      />
      <p className="mt-3 text-sm font-bold text-foreground">
        {searching ? "No memories match this search." : "No memories yet."}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {searching
          ? "Try another phrase or save a new memory."
          : "Save something you want Velora to remember."}
      </p>
      {!searching ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 rounded-full"
          onClick={onCreate}
        >
          Save a memory
        </Button>
      ) : null}
    </div>
  );
}

function RecoveryNotice({
  onRestore,
  pending,
}: {
  onRestore: () => void;
  pending: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/55 px-4 py-3 text-sm"
    >
      <span className="font-medium text-foreground">Memory archived.</span>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        className="rounded-full"
        onClick={onRestore}
      >
        <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
        Restore
      </Button>
    </motion.div>
  );
}

function MemorySkeleton() {
  return (
    <div
      className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
      role="status"
      aria-label="Loading memories"
    >
      <div className="space-y-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="velora-skeleton h-[144px] rounded-lg"
          />
        ))}
      </div>
      <div className="velora-skeleton h-[250px] rounded-lg" />
      <span className="sr-only">Loading memories</span>
    </div>
  );
}
