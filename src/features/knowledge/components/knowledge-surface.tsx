"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  FileText,
  LoaderCircle,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  getKnowledgeQueryKey,
  useKnowledgeQuery,
} from "@/features/knowledge/hooks/use-knowledge-query";
import type {
  CreateKnowledgeNoteInput,
  UpdateKnowledgeNoteInput,
} from "@/features/knowledge/schemas";
import type {
  KnowledgeData,
  KnowledgeNote,
  KnowledgeSummary,
} from "@/features/knowledge/types";
import {
  createKnowledgeNoteAction,
  deleteKnowledgeNoteAction,
  restoreKnowledgeNoteAction,
  updateKnowledgeNoteAction,
} from "@/server/actions/knowledge-actions";

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function notePreview(content: string) {
  const normalized = content.replace(/\s+/g, " ").trim();
  return normalized || "No content yet.";
}

function sortNotes(notes: KnowledgeNote[]) {
  return [...notes].sort((left, right) => {
    if (left.is_pinned !== right.is_pinned) {
      return Number(right.is_pinned) - Number(left.is_pinned);
    }

    return (
      new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
    );
  });
}

function createSummary(notes: KnowledgeNote[]): KnowledgeSummary {
  return {
    latestNote: notes.reduce<KnowledgeNote | null>((latest, note) => {
      if (!latest) return note;

      return new Date(note.updated_at).getTime() >
        new Date(latest.updated_at).getTime()
        ? note
        : latest;
    }, null),
    noteCount: notes.length,
  };
}

function updateKnowledgeData(
  data: KnowledgeData | undefined,
  notes: KnowledgeNote[],
) {
  if (!data) return data;

  const sortedNotes = sortNotes(notes);
  return { notes: sortedNotes, summary: createSummary(sortedNotes) };
}

function createOptimisticNote(
  id: string,
  input: CreateKnowledgeNoteInput,
): KnowledgeNote {
  const now = new Date().toISOString();

  return {
    id,
    user_id: "",
    project_id: null,
    title: input.title,
    content: input.content,
    is_pinned: input.isPinned,
    metadata: {},
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

function applyNoteUpdate(
  note: KnowledgeNote,
  input: UpdateKnowledgeNoteInput,
): KnowledgeNote {
  return {
    ...note,
    title: input.title ?? note.title,
    content: input.content ?? note.content,
    is_pinned: input.isPinned ?? note.is_pinned,
    updated_at: new Date().toISOString(),
  };
}

function matchesSearch(note: KnowledgeNote, query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return true;

  return `${note.title} ${note.content}`
    .toLocaleLowerCase()
    .includes(normalizedQuery);
}

type KnowledgeSurfaceProps = {
  userId: string;
};

export function KnowledgeSurface({ userId }: KnowledgeSurfaceProps) {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recentlyDeleted, setRecentlyDeleted] = useState<KnowledgeNote | null>(
    null,
  );
  const knowledgeQueryKey = getKnowledgeQueryKey(userId, searchQuery);
  const knowledgeQuery = useKnowledgeQuery(userId, searchQuery);
  const data = knowledgeQuery.data;

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [searchInput]);

  function setKnowledgeData(
    updater: (current: KnowledgeData | undefined) => KnowledgeData | undefined,
  ) {
    queryClient.setQueryData<KnowledgeData>(knowledgeQueryKey, updater);
  }

  function invalidateKnowledge() {
    void queryClient.invalidateQueries({ queryKey: ["knowledge", userId] });
  }

  const createNote = useMutation({
    mutationFn: ({ note }: { note: CreateKnowledgeNoteInput }) =>
      createKnowledgeNoteAction(note),
    onMutate: async ({ note }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: knowledgeQueryKey });
      const previous =
        queryClient.getQueryData<KnowledgeData>(knowledgeQueryKey);
      const optimistic = createOptimisticNote(
        `optimistic-${crypto.randomUUID()}`,
        note,
      );

      if (matchesSearch(optimistic, searchQuery)) {
        setKnowledgeData((current) =>
          updateKnowledgeData(current, [optimistic, ...(current?.notes ?? [])]),
        );
      }

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(knowledgeQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (note) => {
      setKnowledgeData((current) => {
        const withoutOptimistic = (current?.notes ?? []).filter(
          (item) => !item.id.startsWith("optimistic-"),
        );

        return matchesSearch(note, searchQuery)
          ? updateKnowledgeData(current, [note, ...withoutOptimistic])
          : updateKnowledgeData(current, withoutOptimistic);
      });
      setComposerOpen(false);
    },
    onSettled: invalidateKnowledge,
  });

  const updateNote = useMutation({
    mutationFn: updateKnowledgeNoteAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: knowledgeQueryKey });
      const previous =
        queryClient.getQueryData<KnowledgeData>(knowledgeQueryKey);
      setKnowledgeData((current) => {
        const notes = (current?.notes ?? [])
          .map((note) =>
            note.id === input.id ? applyNoteUpdate(note, input) : note,
          )
          .filter((note) => matchesSearch(note, searchQuery));

        return updateKnowledgeData(current, notes);
      });
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(knowledgeQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (note) => {
      setKnowledgeData((current) => {
        const remaining = (current?.notes ?? []).filter(
          (item) => item.id !== note.id,
        );

        return matchesSearch(note, searchQuery)
          ? updateKnowledgeData(current, [note, ...remaining])
          : updateKnowledgeData(current, remaining);
      });
    },
    onSettled: invalidateKnowledge,
  });

  const deleteNote = useMutation({
    mutationFn: deleteKnowledgeNoteAction,
    onMutate: async ({ id }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: knowledgeQueryKey });
      const previous =
        queryClient.getQueryData<KnowledgeData>(knowledgeQueryKey);
      setKnowledgeData((current) =>
        updateKnowledgeData(
          current,
          (current?.notes ?? []).filter((note) => note.id !== id),
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(knowledgeQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (_result, { id }, context) => {
      setRecentlyDeleted(
        context?.previous?.notes.find((note) => note.id === id) ?? null,
      );
    },
    onSettled: invalidateKnowledge,
  });

  const restoreNote = useMutation({
    mutationFn: restoreKnowledgeNoteAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (note) => {
      setKnowledgeData((current) => {
        if (!matchesSearch(note, searchQuery)) return current;

        return updateKnowledgeData(current, [
          note,
          ...(current?.notes ?? []).filter((item) => item.id !== note.id),
        ]);
      });
      setRecentlyDeleted(null);
    },
    onSettled: invalidateKnowledge,
  });

  const isMutating =
    createNote.isPending ||
    updateNote.isPending ||
    deleteNote.isPending ||
    restoreNote.isPending;
  const visibleError =
    actionError ?? (knowledgeQuery.error as Error | null)?.message;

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
            <p className="text-sm font-medium text-primary">Notes</p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground sm:text-4xl">
              Keep your thinking close.
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Private notes, easy to search and ready when you need them.
            </p>
          </div>
          <Button
            type="button"
            className="shrink-0 gap-2 px-5"
            onClick={() => setComposerOpen(true)}
          >
            <Plus aria-hidden="true" className="size-4" />
            New note
          </Button>
        </div>

        <div className="relative mt-6 max-w-xl">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <label>
            <span className="sr-only">Search your notes</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search your notes"
              className="h-11 w-full rounded-lg border border-input bg-card py-2 pl-11 pr-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        <AnimatePresence initial={false}>
          {composerOpen ? (
            <NoteComposer
              key="composer"
              pending={createNote.isPending}
              onCancel={() => setComposerOpen(false)}
              onSubmit={(note) => createNote.mutate({ note })}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {recentlyDeleted ? (
            <RecoveryNotice
              key={`deleted-${recentlyDeleted.id}`}
              pending={restoreNote.isPending}
              onRestore={() => restoreNote.mutate({ id: recentlyDeleted.id })}
            />
          ) : null}
        </AnimatePresence>

        {visibleError ? (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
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
                void knowledgeQuery.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {knowledgeQuery.isLoading ? <KnowledgeSkeleton /> : null}

        {!knowledgeQuery.isLoading && data ? (
          <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
            <div>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold text-foreground">
                  {searchQuery ? "Search results" : "Recent notes"}
                </h2>
                {searchQuery ? (
                  <span className="text-xs font-medium text-muted-foreground">
                    {data.notes.length} found
                  </span>
                ) : null}
              </div>

              {data.notes.length ? (
                <motion.ul layout className="mt-3 space-y-2">
                  <AnimatePresence initial={false}>
                    {data.notes.map((note) => (
                      <NoteRow
                        key={note.id}
                        note={note}
                        pending={isMutating}
                        onDelete={() => deleteNote.mutate({ id: note.id })}
                        onUpdate={(input) => updateNote.mutate(input)}
                      />
                    ))}
                  </AnimatePresence>
                </motion.ul>
              ) : (
                <EmptyNotesState
                  searching={Boolean(searchQuery)}
                  onCreate={() => setComposerOpen(true)}
                />
              )}
            </div>

            <KnowledgeSummaryPanel
              summary={data.summary}
              searching={Boolean(searchQuery)}
            />
          </div>
        ) : null}
      </section>
    </motion.div>
  );
}

function NoteComposer({
  onCancel,
  onSubmit,
  pending,
}: {
  onCancel: () => void;
  onSubmit: (note: CreateKnowledgeNoteInput) => void;
  pending: boolean;
}) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({ title, content, isPinned });
  }

  return (
    <motion.form
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={submit}
      className="mt-6 overflow-hidden rounded-lg border border-border bg-secondary/45 p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Note title</span>
          <input
            autoFocus
            required
            maxLength={240}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Note title"
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="flex h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            checked={isPinned}
            onChange={(event) => setIsPinned(event.target.checked)}
            className="size-4 accent-black"
          />
          Pin note
        </label>
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={pending || !title.trim()}
            className="h-11 px-5"
          >
            {pending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : (
              "Create"
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            onClick={onCancel}
            aria-label="Close note form"
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Note content</span>
        <textarea
          maxLength={50_000}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Write what you want to remember."
          className="min-h-32 w-full resize-y rounded-lg border border-input bg-background p-3 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
    </motion.form>
  );
}

function NoteRow({
  note,
  onDelete,
  onUpdate,
  pending,
}: {
  note: KnowledgeNote;
  onDelete: () => void;
  onUpdate: (input: UpdateKnowledgeNoteInput) => void;
  pending: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [isPinned, setIsPinned] = useState(note.is_pinned);

  function reset() {
    setTitle(note.title);
    setContent(note.content);
    setIsPinned(note.is_pinned);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdate({ id: note.id, title, content, isPinned });
    setEditing(false);
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -14 }}
      className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-secondary/40"
    >
      {editing ? (
        <form onSubmit={submit} className="space-y-3">
          <label className="sr-only" htmlFor={`note-title-${note.id}`}>
            Note title
          </label>
          <input
            id={`note-title-${note.id}`}
            required
            maxLength={240}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`note-content-${note.id}`}>
            Note content
          </label>
          <textarea
            id={`note-content-${note.id}`}
            maxLength={50_000}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            className="min-h-28 w-full resize-y rounded-lg border border-input bg-background p-3 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(event) => setIsPinned(event.target.checked)}
                className="size-4 accent-black"
              />
              Pin note
            </label>
            <div className="flex gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={pending || !title.trim()}
                className="rounded-full"
              >
                Save
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                className="rounded-full"
                onClick={() => {
                  reset();
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
            {note.is_pinned ? (
              <Pin aria-hidden="true" className="size-4 fill-current" />
            ) : (
              <FileText aria-hidden="true" className="size-4" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium text-foreground">
                {note.title}
              </p>
              {note.is_pinned ? (
                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                  Pinned
                </span>
              ) : null}
            </div>
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
              {notePreview(note.content)}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              Updated {formatDateTime(note.updated_at)}
            </p>
          </div>
          <div className="flex shrink-0 gap-1 self-start">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              className="size-8"
              onClick={() => setEditing(true)}
              aria-label={`Edit note ${note.title}`}
            >
              <Pencil aria-hidden="true" className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              className="size-8 text-destructive hover:text-destructive"
              onClick={onDelete}
              aria-label={`Archive note ${note.title}`}
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </motion.li>
  );
}

function KnowledgeSummaryPanel({
  summary,
  searching,
}: {
  summary: KnowledgeSummary;
  searching: boolean;
}) {
  return (
    <aside className="surface-subtle p-5">
      <p className="text-xs font-medium text-muted-foreground">
        {searching ? "Results" : "Knowledge"}
      </p>
      <p className="mt-3 text-3xl font-semibold text-foreground">
        {summary.noteCount}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {summary.noteCount === 1 ? "note" : "notes"}
      </p>

      {summary.latestNote ? (
        <div className="mt-6 border-t border-border pt-5">
          <p className="text-xs font-medium text-muted-foreground">
            Most recently updated
          </p>
          <p className="mt-3 truncate text-base font-semibold text-foreground">
            {summary.latestNote.title}
          </p>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
            {notePreview(summary.latestNote.content)}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            {formatDateTime(summary.latestNote.updated_at)}
          </p>
        </div>
      ) : (
        <p className="mt-6 rounded-lg bg-card px-4 py-5 text-sm leading-6 text-muted-foreground">
          Create your first note to begin a private knowledge record.
        </p>
      )}
    </aside>
  );
}

function EmptyNotesState({
  searching,
  onCreate,
}: {
  searching: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="mt-3 rounded-lg border border-dashed border-border bg-secondary/35 px-5 py-8 text-center">
      <FileText
        aria-hidden="true"
        className="mx-auto size-5 text-muted-foreground"
      />
      <p className="mt-3 text-sm font-bold text-foreground">
        {searching ? "No notes match this search." : "No notes yet."}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {searching
          ? "Try another phrase or create a new note."
          : "Create your first note when you are ready."}
      </p>
      {!searching ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 rounded-full"
          onClick={onCreate}
        >
          Create a note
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
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-black/[0.06] bg-velora-linen px-4 py-3 text-sm"
    >
      <span className="font-medium text-foreground">Note archived.</span>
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

function KnowledgeSkeleton() {
  return (
    <div
      className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
      role="status"
      aria-label="Loading notes"
    >
      <div className="space-y-2">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="velora-skeleton h-[124px] rounded-lg"
          />
        ))}
      </div>
      <div className="velora-skeleton h-[250px] rounded-lg" />
      <span className="sr-only">Loading notes</span>
    </div>
  );
}
